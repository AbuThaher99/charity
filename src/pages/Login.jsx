import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useAuth } from '../context/AuthContext';
import { auth, db, activeConfig } from '../lib/firebase';
import { AppError, friendlyError } from '../lib/utils';
import { LanguageSwitch, useI18n } from '../lib/i18n';
import { Button, Card, ErrorBox, Field, Input, Spinner } from '../components/ui';
import { Brand } from '../components/Layout';
import Settings from './Settings';

const BROKEN_CONFIG_CODES = ['auth/invalid-api-key', 'auth/api-key-not-valid.-please-pass-a-valid-api-key.'];
import { useToast } from '../components/Toast';

export default function Login() {
  const { login, bootstrapAdmin, authError, setAuthError } = useAuth();
  const { t } = useI18n();
  const toast = useToast();
  const [setupDone, setSetupDone] = useState(null); // null = checking
  const [checkError, setCheckError] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [fixing, setFixing] = useState(false);

  useEffect(() => {
    getDoc(doc(db, 'meta', 'setup'))
      .then((s) => setSetupDone(s.exists()))
      .catch((e) => {
        setCheckError(e);
        setSetupDone(true); // fall back to the normal login form
      });
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setAuthError(null);
    setBusy(true);
    try {
      if (setupDone) {
        await login(form.email, form.password);
      } else {
        if (!form.name.trim()) throw new AppError('err.nameRequired');
        if (form.password !== form.confirm) throw new AppError('err.passwordMismatch');
        await bootstrapAdmin(form);
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function onForgot() {
    if (!form.email) { setError(new AppError('login.enterEmail')); return; }
    try {
      await sendPasswordResetEmail(auth, form.email.trim());
      toast(t('login.resetSent'));
    } catch (err) {
      setError(err);
    }
  }

  // Recovery only: the saved credentials are set but do not work on this device
  const brokenConfig = !!checkError || BROKEN_CONFIG_CODES.includes(error?.code);
  if (fixing && brokenConfig) return <Settings standalone onBack={() => setFixing(false)} />;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-brand-50 to-slate-50 px-4 py-10">
      <div className="absolute end-4 top-4"><LanguageSwitch className="bg-white" /></div>
      <Brand className="mb-6 scale-110" />
      <Card className="w-full max-w-sm p-6">
        {setupDone === null ? (
          <div className="flex justify-center py-10 text-brand-700"><Spinner /></div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <h1 className="text-lg font-bold">{setupDone ? t('login.signIn') : t('login.firstAdmin')}</h1>
              <p className="text-sm text-slate-500">{setupDone ? t('login.signInHint') : t('login.firstAdminHint')}</p>
            </div>
            {!setupDone && (
              <Field label={t('c.fullName')}>
                <Input value={form.name} onChange={set('name')} required autoComplete="name" />
              </Field>
            )}
            <Field label={t('c.email')}>
              <Input type="email" dir="ltr" value={form.email} onChange={set('email')} required autoComplete="email" inputMode="email" />
            </Field>
            <Field label={t('c.password')}>
              <Input type="password" dir="ltr" value={form.password} onChange={set('password')} required minLength={6}
                autoComplete={setupDone ? 'current-password' : 'new-password'} />
            </Field>
            {!setupDone && (
              <Field label={t('login.confirm')}>
                <Input type="password" dir="ltr" value={form.confirm} onChange={set('confirm')} required minLength={6} autoComplete="new-password" />
              </Field>
            )}
            <ErrorBox error={error || authError} />
            {checkError && <p className="text-xs text-amber-700">{t('login.checkFailed')} {friendlyError(checkError)}</p>}
            <Button type="submit" loading={busy} className="w-full">
              {setupDone ? t('login.signIn') : t('login.createAdmin')}
            </Button>
            {setupDone && (
              <button type="button" onClick={onForgot} className="block w-full text-center text-sm text-brand-700 hover:underline">
                {t('login.forgot')}
              </button>
            )}
          </form>
        )}
      </Card>
      <p className="mt-6 text-center text-xs text-slate-500">
        {t('login.project')} <b dir="ltr">{activeConfig?.projectId}</b>
        {brokenConfig && (
          <>
            {' · '}
            <button type="button" onClick={() => setFixing(true)} className="text-brand-700 hover:underline">
              {t('login.changeConn')}
            </button>
          </>
        )}
      </p>
    </div>
  );
}
