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
  'opponent_name', 'opponent_role', 'file_category', 'case_number',
  'case_year', 'court_name', 'circuit', 'city', 'importance', 'alert_notes'
]);
const CASE_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'client_name', 'client_phone', 'client_email', 'client_role',
  'opponent_name', 'case_number', 'case_year', 'court_name', 'circuit', 'case_type',
  'case_subject', 'case_code', 'created_at', 'client_address', 'opponent_phone',
  'opponent_address', 'client_national_id', 'opponent_national_id', 'opponent_email',
  'opponent_role', 'legal_file_id', 'proceeding_type', 'category', 'importance',
  'alert_notes', 'city', 'status', 'case_title', 'title', 'notes', 'case_first_session_date',
  'first_session_date', 'case_stage', 'case_city', 'case_importance', 'case_alert_notes',
  'case_notes', 'judgment_date', 'judgment_summary', 'judgment_text', 'judgment_type',
  'main_file_code', 'main_file_id', 'stage_kind', 'stage_name', 'stage_status', 'stage_order',
  'stage_type', 'stage_notes', 'parent_stage_id', 'root_stage_id', 'updated_at'
]);
const SESSION_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'case_id', 'session_date', 'case_status', 'decision', 'created_at',
  'updated_at', 'proceeding_id', 'legal_file_id', 'court_name', 'circuit', 'city', 'required_action',
  'responsible_user_id', 'followup_date', 'notes', 'responsible_name', 'session_status',
  'stage_id', 'main_file_code', 'main_file_id'
]);
const PARTY_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'case_id', 'legal_file_id', 'party_type', 'name', 'role', 'phone',
  'national_id', 'email', 'address', 'power_of_attorney_number', 'power_of_attorney_year',
  'notary_office', 'notes', 'created_at', 'updated_at'
]);
const FEE_SYNC_COLUMNS = new Set([
  'case_id', 'total', 'paid', 'remaining', 'notes', 'created_at', 'updated_at'
]);
const PAYMENT_SYNC_COLUMNS = new Set([
  'id', 'case_id', 'amount', 'date', 'note', 'created_at', 'updated_at'
]);
const EXPENSE_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'case_id', 'office_file_id', 'amount', 'expense_date', 'category',
  'description', 'receipt_path', 'created_by', 'created_at', 'updated_at'
]);
const FINANCIAL_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'transaction_type', 'transaction_scope', 'case_id', 'office_file_id',
  'amount', 'transaction_date', 'category', 'description', 'payment_method', 'paid_from',
  'receipt_path', 'created_by', 'created_at', 'updated_at'
]);
const DOCUMENT_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'case_id', 'office_file_id', 'name', 'local_path', 'operation', 'created_at'
]);
const DEADLINE_SYNC_COLUMNS = new Set([
  'id', 'office_id', 'case_id', 'legal_file_id', 'preset', 'label', 'start_date', 'days',
  'lead_days', 'due_date', 'note', 'completed', 'cancelled', 'appeal_info', 'created_at', 'updated_at'
]);
function pick(obj: any, cols: Set<string>) {
  const out: any = {};
  for (const [k, v] of Object.entries(obj || {})) if (cols.has(k)) out[k] = v;
  return out;
}

// القيم التي يقبلها قيد CHECK في عمود cases.proceeding_type على الخادم
const SERVER_PROCEEDING_TYPES = new Set([
  'first_instance', 'appeal', 'cassation', 'retrial', 'opposition',
  'enforcement', 'execution_objection', 'other'
]);

/** يحوّل نوع المرحلة المحلي (ومنه registration وadministrative_high) إلى قيمة يقبلها الخادم. */
export function toServerProceedingType(kind?: string | null): string {
  if (!kind) return 'first_instance';
  return SERVER_PROCEEDING_TYPES.has(kind) ? kind : 'other';
}

export function mapCasePayload(source: any) {
  const payload = pick(source, CASE_SYNC_COLUMNS);
  payload.proceeding_type = toServerProceedingType(payload.proceeding_type || source?.stage_kind);
  payload.importance = payload.importance || 'normal';
  payload.case_code = payload.case_code || payload.main_file_code || payload.id;
  return payload;
}

export function mapSessionPayload(source: any) {
  const payload = pick(source, SESSION_SYNC_COLUMNS);
  const status = String(source.case_status || '');
  payload.session_status = source.session_status || (
    /حكم|محجوز/.test(status) ? 'judged' : /شطب/.test(status) ? 'struck' : /موقوف/.test(status) ? 'closed' : /مؤجل/.test(status) ? 'adjourned' : 'new'
  );
  return payload;
}

export function mapLegalFilePayload(source: any) {
  const payload = pick(source, LEGAL_FILE_SYNC_COLUMNS);
  if (payload.file_type === 'procedural') payload.file_type = 'government_service';
  payload.metadata = payload.metadata || {};
  return payload;
}

const TABLE_FOR_OP: Record<string, string> = {
  insert_case: 'cases',
  update_case: 'cases',
  insert_session: 'sessions',
  update_session: 'sessions',
  upsert_legal_file: 'legal_files',
  insert_case_party: 'case_parties',
  update_case_party: 'case_parties',
  upsert_fee: 'fees',
  insert_payment: 'payments',
  update_payment: 'payments',
  insert_expense: 'expenses',
  update_expense: 'expenses',
  insert_financial_transaction: 'financial_transactions',
  update_financial_transaction: 'financial_transactions',
  insert_file_document: 'file_documents',
  update_file_document: 'file_documents',
  upsert_deadline: 'deadlines',
  update_deadline: 'deadlines'
};

const CONFLICT_FOR_TABLE: Record<string, string> = {
  legal_files: 'id', cases: 'id', sessions: 'id', case_parties: 'id', fees: 'case_id',
  payments: 'id', expenses: 'id', financial_transactions: 'id', file_documents: 'id', deadlines: 'id'
};

function mapPayloadForTable(table: string, source: any) {
  if (table === 'sessions') return mapSessionPayload(source);
  if (table === 'cases') return mapCasePayload(source);
  if (table === 'legal_files') return mapLegalFilePayload(source);
  if (table === 'case_parties') return pick(source, PARTY_SYNC_COLUMNS);
  if (table === 'fees') return pick(source, FEE_SYNC_COLUMNS);
  if (table === 'payments') return pick(source, PAYMENT_SYNC_COLUMNS);
  if (table === 'expenses') {
    const payload = pick(source, EXPENSE_SYNC_COLUMNS);
    if (source.date && !payload.expense_date) payload.expense_date = source.date;
    if (source.legal_file_id && !payload.office_file_id) payload.office_file_id = source.legal_file_id;
    return payload;
  }
  if (table === 'financial_transactions') return pick(source, FINANCIAL_SYNC_COLUMNS);
  if (table === 'file_documents') {
    const payload = pick(source, DOCUMENT_SYNC_COLUMNS);
    if (source.legal_file_id && !payload.office_file_id) payload.office_file_id = source.legal_file_id;
    if (source.file_path && !payload.local_path) payload.local_path = source.file_path;
    return payload;
  }
  if (table === 'deadlines') return pick(source, DEADLINE_SYNC_COLUMNS);
  return source;
}

export type SyncResult = { synced: number; error: string | null };
let syncInFlight: Promise<SyncResult> | null = null;

/**
 * يرفع الطابور ويُرجع الحقيقة: ما نجح وما فشل. العمليات الفاشلة تبقى في الطابور ولا تُعدّ نجاحاً.
 * استدعاءان متزامنان (يدوي وتلقائي) يشتركان في تشغيل واحد بدل تشغيلين متوازيين.
 */
export function syncLocalToSupabase(): Promise<SyncResult> {
  if (!syncInFlight) {
    syncInFlight = runSync().finally(() => { syncInFlight = null; });
  }
  return syncInFlight;
}

async function runSync(): Promise<SyncResult> {
  try {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) {
      return { synced: 0, error: 'لا توجد جلسة دخول إلى Supabase؛ لم يُرفع شيء (العمليات المعلّقة محفوظة محلياً).' };
    }
    const pending = await db.pendingOperations.toArray();
    let count = 0;
    const failures: string[] = [];

    // صف فشلت إحدى عملياته: نؤجّل كل عملياته اللاحقة حتى لا تُكتب نسخة أقدم فوق أحدث بعد إعادة المحاولة
    const blockedRows = new Set<string>();
    for (const op of pending) {
      const table = TABLE_FOR_OP[op.operation];
      if (!table) { failures.push(`عملية غير مدعومة: ${op.operation}`); continue; }
      const conflict = CONFLICT_FOR_TABLE[table] || 'id';
      const rowIdentity = op.data?.[conflict] ?? op.data?.id ?? '';
      const rowKey = `${table}:${rowIdentity}`;
      if (rowIdentity && blockedRows.has(rowKey)) continue;
      const payload = mapPayloadForTable(table, op.data);
      let { error } = await supabase.from(table).upsert([payload], { onConflict: conflict });
      if (error && table === 'cases' && /column|schema cache/i.test(error.message || '')) {
        // خادم أقدم دون أعمدة المراحل: نعيد المحاولة بدونها (كما في التطبيق السابق)
        const { stage_kind, stage_order, main_file_code, ...legacy } = payload || {};
        ({ error } = await supabase.from(table).upsert([legacy], { onConflict: 'id' }));
      }
      if (error) {
        failures.push(`${table}: ${error.message}`);
        if (rowIdentity) blockedRows.add(rowKey);
        continue;
      }
      if (op.id) await db.pendingOperations.delete(op.id);
      count++;
    }

    return { synced: count, error: failures.length ? `تعذر رفع ${failures.length} عملية — ${failures[0]}` : null };
  } catch (err: any) {
    return { synced: 0, error: err?.message || 'خطأ أثناء المزامنة' };
  }
}
