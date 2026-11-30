import { createClient } from '@supabase/supabase-js';
import { db, OFFICE_INFO } from './dexieDb';

export const SUPABASE_URL = 'https://mgvyieyismzzvdejsvcv.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_Obvn8vwZH83pekq1sKthhw_igDQUlOV';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  // الدخول يُحفظ على الجهاز ويتجدد تلقائيًا: يُدخَل مرة واحدة فقط
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qayd-supabase-auth' }
});

export interface SyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncTime: string | null;
  lastError: string | null;
}

export async function testSupabaseConnection(): Promise<{ ok: boolean; message: string }> {
  try {
    // 1) هل الخادم قابل للوصول؟
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_ANON_KEY },
      signal: controller.signal
    });
    window.clearTimeout(timeout);
    if (!res.ok) return { ok: false, message: `تعذر الوصول إلى Supabase (رمز ${res.status})` };
    // 2) سياسات الأمان تشترط مستخدماً مسجّلاً (authenticated)؛ بدون جلسة لن تُقبل أي كتابة.
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      return { ok: false, message: 'الخادم متاح لكن لا توجد جلسة دخول؛ المزامنة تتطلب تسجيل الدخول لأن سياسات الأمان ترفض الطلبات المجهولة' };
    }
    return { ok: true, message: 'متصل بسحابة Supabase ومسجّل الدخول' };
  } catch (err: any) {
    if (err?.name === 'AbortError') return { ok: false, message: 'انتهت مهلة الاتصال بخادم Supabase بعد 10 ثوانٍ' };
    return { ok: false, message: err?.message || 'تعذر الاتصال بالخادم البعيد' };
  }
}

const LEGAL_FILE_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'file_code', 'file_type', 'title', 'status',
  'client_name', 'client_phone', 'client_email', 'client_national_id',
  'client_address', 'description', 'responsible_user_id', 'opened_at',
  'closed_at', 'metadata', 'created_at', 'updated_at', 'client_role',
  'opponent_name', 'opponent_role', 'opponent_phone', 'opponent_national_id',
  'opponent_address', 'requested_work', 'required_documents', 'required_procedures',
  'file_category', 'case_number', 'case_year', 'court_name', 'circuit', 'city',
  'importance', 'alert_notes'
]);
function pick(obj: any, cols: Set<string>) {
  const out: any = {};
  for (const [k, v] of Object.entries(obj || {})) if (cols.has(k)) out[k] = v;
  return out;
}

const TABLE_FOR_OP: Record<string, string> = {
  insert_case: 'cases',
  update_case: 'cases',
  insert_session: 'sessions',
  update_session: 'sessions',
  upsert_legal_file: 'legal_files'
};

/** يرفع الطابور ويُرجع الحقيقة: ما نجح وما فشل. العمليات الفاشلة تبقى في الطابور ولا تُعدّ نجاحاً. */
export async function syncLocalToSupabase(): Promise<{ synced: number; error: string | null }> {
  try {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) {
      return { synced: 0, error: 'لا توجد جلسة دخول إلى Supabase؛ لم يُرفع شيء (العمليات المعلّقة محفوظة محلياً).' };
    }
    const pending = await db.pendingOperations.toArray();
    let count = 0;
    const failures: string[] = [];

    for (const op of pending) {
      const table = TABLE_FOR_OP[op.operation];
      if (!table) { failures.push(`عملية غير مدعومة: ${op.operation}`); continue; }
      let payload = op.data;
      if (table === 'sessions') { const { roll, ...rest } = payload || {}; payload = rest; } // الرول محلي فقط
      if (table === 'legal_files') payload = pick(payload, LEGAL_FILE_SYNC_COLUMNS); // أعمدة الخادم فقط
      let { error } = await supabase.from(table).upsert([payload], { onConflict: 'id' });
      if (error && table === 'cases' && /column|schema cache/i.test(error.message || '')) {
        // خادم أقدم دون أعمدة المراحل: نعيد المحاولة بدونها (كما في التطبيق السابق)
        const { stage_kind, stage_order, main_file_code, ...legacy } = payload || {};
        ({ error } = await supabase.from(table).upsert([legacy], { onConflict: 'id' }));
      }
      if (error) { failures.push(`${table}: ${error.message}`); continue; }
      if (op.id) await db.pendingOperations.delete(op.id);
      count++;
    }

    return { synced: count, error: failures.length ? `تعذر رفع ${failures.length} عملية — ${failures[0]}` : null };
  } catch (err: any) {
    return { synced: 0, error: err?.message || 'خطأ أثناء المزامنة' };
  }
}
