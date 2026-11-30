import React, { useEffect, useState } from 'react';
import { Cloud, FolderOpen, LogIn, LogOut, ShieldCheck, DatabaseBackup } from 'lucide-react';
import { getAuthState, onAuthChange, signIn, signOut, signInFromLegacyBackup, sendLoginCode, verifyLoginCode, verifyLoginLink, setNewPassword, AuthState } from '../services/auth';
import { buildBackupData } from '../services/backup';

const DEFAULT_EMAIL = 'mahmoud.abdelhamyd@gmail.com';

/** لوحة واحدة: دخول Supabase + مجلد المكتب (ميجا) + نسخة احتياطية. */
export const OfficeConnectionsPanel: React.FC = () => {
  const api = window.electronAPI;
  const isDesktop = !!api?.isElectron;
  const [auth, setAuth] = useState<AuthState>({ signedIn: false, email: null });
  const [email, setEmail] = useState(DEFAULT_EMAIL);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [loginLink, setLoginLink] = useState('');
  const [newPw, setNewPw] = useState('');
  const [root, setRoot] = useState<string>('');
  const [bkMsg, setBkMsg] = useState('');

  useEffect(() => {
    getAuthState().then(setAuth).catch(() => {});
    const off = onAuthChange(setAuth);
    api?.getOfficeSettings?.().then((r) => r?.officeRoot && setRoot(r.officeRoot));
    return off;
  }, []);

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await signIn(email, password);
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) setPassword('');
    } catch (err: any) {
      setMsg({ ok: false, text: 'تعذر الاتصال: ' + (err?.message || err) });
    }
    setBusy(false);
  };

  const doSendCode = async () => {
    setBusy(true); setMsg(null);
    try { const r = await sendLoginCode(email); setMsg({ ok: r.ok, text: r.message }); if (r.ok) setCodeSent(true); }
    catch (err: any) { setMsg({ ok: false, text: 'تعذر الاتصال: ' + (err?.message || err) }); }
    setBusy(false);
  };
  const doVerifyCode = async () => {
    setBusy(true); setMsg(null);
    try { const r = await verifyLoginCode(email, code); setMsg({ ok: r.ok, text: r.message }); if (r.ok) { setCode(''); setCodeSent(false); } }
    catch (err: any) { setMsg({ ok: false, text: 'تعذر الاتصال: ' + (err?.message || err) }); }
    setBusy(false);
  };
  const doVerifyLink = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await verifyLoginLink(loginLink);
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) setLoginLink('');
    } catch (err: any) {
      setMsg({ ok: false, text: 'تعذر التحقق من الرابط: ' + (err?.message || err) });
    }
    setBusy(false);
  };
  const doSetPassword = async () => {
    setBusy(true); setMsg(null);
    try { const r = await setNewPassword(newPw); setMsg({ ok: r.ok, text: r.message }); if (r.ok) setNewPw(''); }
    catch (err: any) { setMsg({ ok: false, text: 'تعذر الاتصال: ' + (err?.message || err) }); }
    setBusy(false);
  };

  const importLegacy = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await signInFromLegacyBackup(await f.text());
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok && r.email) setEmail(r.email);
    } catch (err: any) {
      setMsg({ ok: false, text: 'تعذر الاتصال: ' + (err?.message || err) });
    }
    setBusy(false);
  };

  const changeRoot = async () => {
    const r = await api?.chooseOfficeRoot?.();
    if (r?.success && r.officeRoot) setRoot(r.officeRoot);
  };

  const backupNow = async () => {
    if (!api?.writeBackup) return;
    const data = await buildBackupData();
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const r = await api.writeBackup(`qayd-backup-${stamp}`, JSON.stringify(data));
    setBkMsg(r.success ? 'تم الحفظ: ' + r.path : 'تعذر الحفظ: ' + (r.error || ''));
  };

  const card = 'bg-white border border-[#E5E1D8] p-5 rounded shadow-xs space-y-3';
  const input = 'w-full h-9 px-3 text-xs border border-[#D5D0C5] rounded bg-[#FBFAF7] focus:outline-none focus:border-[#0B1A2A]';
  const btn = 'h-9 px-4 text-xs font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* دخول Supabase */}
      <div className={card}>
        <div className="flex items-center gap-2 pb-2 border-b border-[#E5E1D8]">
          <ShieldCheck size={18} className="text-[#0B1A2A]" />
          <h2 className="text-xs font-bold text-[#0B1A2A]">حساب المكتب (Supabase)</h2>
        </div>
        {auth.signedIn ? (
          <div className="space-y-3">
            <p className="text-xs text-[#1F6B45]">مسجّل الدخول: <strong dir="ltr">{auth.email}</strong> — المزامنة السحابية متاحة.</p>
            <div className="space-y-1.5 pt-2 border-t border-[#E5E1D8]">
              <p className="text-[0.6875rem] text-[#5A6472]">تعيين كلمة مرور جديدة تعرفها (اختياري):</p>
              <div className="flex gap-2">
                <input className={input} dir="ltr" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="كلمة مرور جديدة (8 أحرف فأكثر)" />
                <button type="button" disabled={busy || !newPw} onClick={doSetPassword} className={`${btn} text-white bg-[#0B1A2A] disabled:opacity-60 shrink-0`}>حفظ</button>
              </div>
              {msg && <p className={`text-[0.6875rem] ${msg.ok ? 'text-[#1F6B45]' : 'text-[#A6403A]'}`}>{msg.text}</p>}
            </div>
            <button onClick={() => signOut()} className={`${btn} border border-[#D5D0C5] text-[#0B1A2A] bg-[#FBFAF7]`}>
              <LogOut size={14} /><span>تسجيل الخروج</span>
            </button>
          </div>
        ) : (
          <form onSubmit={doLogin} className="space-y-2">
            <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
              التطبيق يعمل دون إنترنت ودون دخول. سجّل الدخول مرة واحدة فقط: يُحفظ الدخول على هذا الجهاز ويتجدد تلقائيًا فلا يُطلب منك ثانيةً (الحساب يجب أن يكون عضوًا في المكتب).
            </p>
            <input className={input} dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="البريد الإلكتروني" required />
            <input className={input} dir="ltr" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" required />
            <button disabled={busy} className={`${btn} text-white bg-[#0B1A2A] hover:bg-[#152B42] disabled:opacity-60`}>
              <LogIn size={14} /><span>{busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'}</span>
            </button>
            {msg && <p className={`text-[0.6875rem] ${msg.ok ? 'text-[#1F6B45]' : 'text-[#A6403A]'}`}>{msg.text}</p>}
            <div className="pt-2 border-t border-[#E5E1D8] space-y-1.5">
              <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
                <strong>لا تتذكر كلمة المرور؟</strong> ادخل برمز يصل إلى بريدك (بدون كلمة مرور)، ثم عيّن كلمة جديدة بعد الدخول.
              </p>
              <button type="button" disabled={busy || !email} onClick={doSendCode} className={`${btn} border border-[#0B1A2A] text-[#0B1A2A] bg-white disabled:opacity-60`}>
                <span>{codeSent ? 'إعادة إرسال الرمز' : 'إرسال رمز الدخول إلى بريدي'}</span>
              </button>
              {codeSent && (
                <div className="flex gap-2">
                  <input className={input} dir="ltr" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="الرمز الوارد في البريد" />
                  <button type="button" disabled={busy || !code} onClick={doVerifyCode} className={`${btn} text-white bg-[#0B1A2A] disabled:opacity-60 shrink-0`}>تأكيد</button>
                </div>
              )}
              <div className="pt-1 space-y-1.5">
                <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
                  إذا وصلك <strong>رابط</strong> بدل الرمز: لا تفتحه. انسخ الرابط من البريد والصقه هنا لفتح الجلسة داخل التطبيق.
                </p>
                <textarea
                  className={`${input} h-16 py-2 resize-none`}
                  dir="ltr"
                  value={loginLink}
                  onChange={(e) => setLoginLink(e.target.value)}
                  placeholder="الصق رابط الدخول من البريد هنا"
                />
                <button type="button" disabled={busy || !loginLink.trim()} onClick={doVerifyLink} className={`${btn} w-full text-white bg-[#0B1A2A] disabled:opacity-60`}>
                  دخول من الرابط الملصوق داخل التطبيق
                </button>
              </div>
            </div>
            <div className="pt-2 border-t border-[#E5E1D8] space-y-1">
              <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
                إن ظهرت «كلمة المرور خطأ»: التطبيق القديم كان يبدّل كلمة مرور المزامنة تلقائيًا ويحفظها عنده فقط، فكلمتك القديمة لم تعد صالحة.
                استخدم نسخة احتياطية كاملة من التطبيق القديم ليقرأ منها الدخول:
              </p>
              <label className={`${btn} border border-[#D5D0C5] text-[#0B1A2A] bg-[#FBFAF7] ${busy ? 'opacity-60' : ''}`}>
                <span>الدخول من نسخة التطبيق القديم (JSON)</span>
                <input type="file" accept=".json" onChange={importLegacy} disabled={busy} className="hidden" />
              </label>
              <p className="text-[0.625rem] text-[#8A93A0]">أو عيّن كلمة مرور جديدة من لوحة Supabase: Authentication ← Users ← اختر الحساب ← Send password recovery / Update password.</p>
            </div>
          </form>
        )}
      </div>

      {/* مجلد المكتب وميجا */}
      <div className={card}>
        <div className="flex items-center gap-2 pb-2 border-b border-[#E5E1D8]">
          <Cloud size={18} className="text-[#0B1A2A]" />
          <h2 className="text-xs font-bold text-[#0B1A2A]">مستندات وملفات الموكلين (ميجا)</h2>
        </div>
        {isDesktop ? (
          <>
            <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
              كل مستند تضيفه يُحفظ تلقائيًا في مجلد المكتب أدناه داخل مجلد القضية. اجعل تطبيق <strong>MEGA</strong> (سطح المكتب) يزامن هذا المجلد
              فتصل الملفات إلى سحابة ميجا دون أي خطوة إضافية. (بديل مجاني: Syncthing بين أجهزتك).
            </p>
            <div className="text-[0.6875rem] bg-[#FBFAF7] border border-[#E5E1D8] rounded p-2 break-all" dir="ltr">{root || '—'}</div>
            <div className="flex gap-2">
              <button onClick={() => api?.openOfficeRoot?.()} className={`${btn} flex-1 border border-[#D5D0C5] text-[#0B1A2A] bg-[#FBFAF7]`}>
                <FolderOpen size={14} /><span>فتح المجلد</span>
              </button>
              <button onClick={changeRoot} className={`${btn} flex-1 border border-[#D5D0C5] text-[#0B1A2A] bg-[#FBFAF7]`}>
                <span>تغيير المجلد</span>
              </button>
            </div>
            <button onClick={backupNow} className={`${btn} w-full text-white bg-[#0B1A2A] hover:bg-[#152B42]`}>
              <DatabaseBackup size={14} /><span>نسخة احتياطية للبيانات الآن (تُحفظ في المجلد)</span>
            </button>
            {bkMsg && <p className="text-[0.6875rem] text-[#5A6472] break-all">{bkMsg}</p>}
            <p className="text-[0.625rem] text-[#8A93A0]">تُؤخذ نسخة احتياطية تلقائية مرة يوميًا عند فتح التطبيق، وتُحفظ آخر 30 نسخة.</p>
          </>
        ) : (
          <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
            حفظ المستندات في مجلد المكتب ومزامنتها مع ميجا متاح في نسخة سطح المكتب فقط. في المتصفح تُحفظ المستندات داخل قاعدة المتصفح.
          </p>
        )}
      </div>
    </div>
  );
};
