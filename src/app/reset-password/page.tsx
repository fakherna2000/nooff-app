'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export default function ResetPassword() {
  const initialized = useRef(false);
  const token = useRef('');
  const [mode, setMode] = useState<'loading' | 'request' | 'change' | 'sent' | 'done'>('loading');
  const [english, setEnglish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const t = (ar: string, en: string) => english ? en : ar;

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const url = new URL(location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    const en = url.searchParams.get('lang') === 'en' || (!url.searchParams.has('lang') && navigator.language.startsWith('en'));
    setEnglish(en);
    history.replaceState(null, '', url.pathname);
    if (hash.get('type') === 'recovery' && hash.get('access_token')) {
      token.current = hash.get('access_token')!;
      setMode('change');
    } else {
      setMode('request');
      if (url.hash || url.searchParams.has('error')) setError(en ? 'This link is invalid or expired. Request a new one.' : 'الرابط غير صالح أو انتهت مدته. اطلب رابطاً جديداً.');
    }
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (mode !== 'request' && mode !== 'change')) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const change = mode === 'change';
    setError('');
    if (change && data.get('password') !== data.get('confirm')) {
      setError(t('كلمتا المرور غير متطابقتين.', 'Passwords do not match.'));
      return;
    }
    if (!isSupabaseConfigured()) {
      setError(t('استعادة الحساب غير متاحة في وضع المعاينة.', 'Recovery is unavailable in preview mode.'));
      return;
    }
    setBusy(true);
    try {
      const redirect = location.origin + '/reset-password';
      const result = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1/' + (change ? 'user' : 'recover?redirect_to=' + encodeURIComponent(redirect)), {
        method: change ? 'PUT' : 'POST', cache: 'no-store',
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, 'Content-Type': 'application/json', ...(change ? { Authorization: 'Bearer ' + token.current } : {}) },
        body: JSON.stringify(change ? { password: data.get('password') } : { email: String(data.get('email')).trim() }),
      });
      if (change && [401, 403].includes(result.status)) {
        token.current = ''; form.reset(); setMode('request');
        setError(t('انتهت صلاحية الرابط. اطلب رابطاً جديداً.', 'Link expired. Request a new one.'));
      } else if (!result.ok) {
        setError(result.status === 429 ? t('انتظر قليلاً قبل إعادة المحاولة.', 'Please wait before trying again.') : change ? t('تعذر حفظ الكلمة. جرّب كلمة أقوى أو اطلب رابطاً جديداً.', 'Could not save. Try a stronger password or request a new link.') : t('تعذر إرسال طلب الاستعادة. حاول لاحقاً.', 'Could not send the request. Try again later.'));
      } else {
        form.reset(); token.current = ''; setMode(change ? 'done' : 'sent');
      }
    } catch {
      setError(t('تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مجدداً.', 'Check your internet connection and try again.'));
    } finally { setBusy(false); }
  }

  return <main className="min-h-screen grid place-items-center p-4" lang={english ? 'en' : 'ar'} dir={english ? 'ltr' : 'rtl'}>
    <section className="card w-full max-w-md space-y-4">
      <h1 className="text-xl font-bold">{t('استعادة كلمة المرور', 'Reset your password')}</h1>
      {mode === 'loading' && <p>{t('لحظة من فضلك…', 'Please wait…')}</p>}
      {(mode === 'request' || mode === 'change') && <form key={mode} onSubmit={submit} className="space-y-4">
        {mode === 'request' ? <label className="block">{t('البريد الإلكتروني المسجّل لدى المركز', 'Email registered with the clinic')}<input name="email" className="input" dir="ltr" autoComplete="email" type="email" required /></label> : <>
          <label className="block">{t('كلمة مرور جديدة (٨ أحرف على الأقل)', 'New password (at least 8 characters)')}<input name="password" className="input" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
          <label className="block">{t('تأكيد كلمة المرور', 'Confirm password')}<input name="confirm" className="input" type="password" autoComplete="new-password" required /></label>
        </>}
        <button disabled={busy} className="btn-primary w-full">{mode === 'request' ? t('إرسال رابط الاستعادة', 'Send reset link') : t('حفظ كلمة المرور', 'Save password')}</button>
      </form>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {mode === 'sent' && <p role="status">{t('إذا كان البريد مرتبطاً بحساب، سيصلك رابط استعادة. تحقق أيضاً من البريد غير المرغوب فيه.', 'If the email is registered, a reset link will arrive. Check your spam folder too.')}</p>}
      {mode === 'done' && <p role="status">{t('تم تغيير كلمة المرور. ارجع للتطبيق وسجّل الدخول بالكلمة الجديدة.', 'Password changed. Return to the app and sign in with your new password.')}</p>}
      <a className="block underline" href="/portal">{t('العودة لتسجيل الدخول', 'Back to sign in')}</a>
    </section>
  </main>;
}
