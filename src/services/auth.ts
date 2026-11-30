import { supabase } from '../db/supabaseClient';

export interface AuthState {
  signedIn: boolean;
  email: string | null;
}

export async function getAuthState(): Promise<AuthState> {
  const { data } = await supabase.auth.getSession();
  return { signedIn: !!data.session, email: data.session?.user?.email ?? null };
}

/** يحوّل أخطاء Supabase إلى سبب واضح بالعربية (بدل رسالة واحدة مضلّلة). */
function explain(error: { message?: string; status?: number; code?: string }): string {
  const m = error.message || '';
  if (/invalid login|invalid_credentials/i.test(m + (error.code || ''))) return 'البريد أو كلمة المرور غير صحيحة (إن لم تتذكرها استخدم «دخول برمز يصل إلى بريدك» أدناه)';
  if (/email not confirmed/i.test(m)) return 'البريد لم يُفعَّل بعد: افتح رسالة التفعيل في بريدك أو استخدم الدخول برمز البريد';
  if (/invalid api key|apikey/i.test(m)) return 'مفتاح Supabase المضمّن في التطبيق غير صالح';
  if (/rate limit|too many/i.test(m)) return 'محاولات كثيرة؛ انتظر دقيقة ثم أعد المحاولة';
  if (/signups? not allowed|not allowed/i.test(m)) return 'هذا البريد غير مسجّل كمستخدم في Supabase (Authentication ← Users)';
  if (/failed to fetch|network|fetch/i.test(m)) return 'تعذر الوصول إلى Supabase: تحقق من الإنترنت';
  if (/expired|invalid.*(token|otp)|token has expired/i.test(m)) return 'الرمز غير صحيح أو انتهت صلاحيته؛ اطلب رمزًا جديدًا';
  return m || 'خطأ غير معروف';
}

export async function signIn(email: string, password: string): Promise<{ ok: boolean; message: string }> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, message: explain(error) };
  return { ok: true, message: 'تم تسجيل الدخول' };
}

/** الخطوة 1: يرسل Supabase رمزًا إلى البريد (دون كلمة مرور). لا يُنشئ مستخدمًا جديدًا. */
export async function sendLoginCode(email: string): Promise<{ ok: boolean; message: string }> {
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
  if (error) return { ok: false, message: explain(error) };
  return { ok: true, message: 'أُرسلت رسالة إلى بريدك؛ أدخل الرمز المكوّن من أرقام الوارد فيها' };
}

/** الخطوة 2: التحقق من الرمز وفتح الجلسة. */
export async function verifyLoginCode(email: string, code: string): Promise<{ ok: boolean; message: string }> {
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  if (error) return { ok: false, message: explain(error) };
  return { ok: true, message: 'تم تسجيل الدخول' };
}

/** بعد الدخول: تعيين كلمة مرور جديدة معروفة لك من داخل التطبيق. */
export async function setNewPassword(password: string): Promise<{ ok: boolean; message: string }> {
  if (password.length < 8) return { ok: false, message: 'كلمة المرور 8 أحرف على الأقل' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: explain(error) };
  return { ok: true, message: 'تم تعيين كلمة المرور الجديدة' };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

export function onAuthChange(cb: (s: AuthState) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_e, session) => cb({ signedIn: !!session, email: session?.user?.email ?? null }));
  return () => data.subscription.unsubscribe();
}

/**
 * التطبيق القديم كان يغيّر كلمة مرور حساب المزامنة تلقائيًا إلى كلمة عشوائية قوية ويحفظها محليًا فقط (جدول offices).
 * لذلك لا تنفع كلمة المرور/الـ PIN القديمة. هذه الدالة تقرأها من ملف نسخة احتياطية كاملة صادرة من التطبيق القديم
 * وتجرّب الدخول بها، دون تخزينها في أي مكان (الجلسة فقط).
 */
export async function signInFromLegacyBackup(jsonText: string): Promise<{ ok: boolean; message: string; email?: string }> {
  let json: any;
  try { json = JSON.parse(jsonText); } catch { return { ok: false, message: 'الملف ليس نسخة احتياطية صالحة' }; }
  const offices: any[] = json?.tables?.offices || [];
  const candidates = offices.filter((o) => o?.email && (o.sync_password || o.pin));
  if (!candidates.length) return { ok: false, message: 'لا توجد بيانات دخول داخل هذه النسخة (تأكد أنها نسخة كاملة من التطبيق القديم)' };
  for (const o of candidates) {
    for (const pw of [o.sync_password, o.pin].filter(Boolean)) {
      const { error } = await supabase.auth.signInWithPassword({ email: String(o.email).trim(), password: String(pw) });
      if (!error) return { ok: true, message: 'تم الدخول ببيانات التطبيق القديم', email: o.email };
    }
  }
  return { ok: false, message: 'لم تنجح بيانات النسخة؛ أعد تعيين كلمة المرور من لوحة Supabase (Authentication ← Users)' };
}
