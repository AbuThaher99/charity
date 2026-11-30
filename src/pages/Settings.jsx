import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import {
  CONFIG_FIELDS, activeConfig, clearConfig, decodeSetupParam, encodeSetupLink, getLocalConfig,
  isConfigValid, isConfigured, parseConfigText, saveConfig, withSecondaryApp, cleanConfig,
} from '../lib/firebase';
import { AppError, friendlyError } from '../lib/utils';
import { LanguageSwitch, useI18n } from '../lib/i18n';
import { Button, Card, Field, Icon, Input, PageHeader, Textarea } from '../components/ui';
import { Brand } from '../components/Layout';
import { useToast } from '../components/Toast';

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new AppError('err.timeout')), ms)),
  ]);
}

export default function Settings({ standalone = false, onBack }) {
  const toast = useToast();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const fromLink = useMemo(() => {
    const p = params.get('config');
    return p ? decodeSetupParam(p) : null;
  }, [params]);

  const [cfg, setCfg] = useState(() => fromLink || activeConfig || {});
  const [paste, setPaste] = useState('');
  const [test, setTest] = useState(null); // {ok, msg}
  const [testing, setTesting] = useState(false);
  const valid = isConfigValid(cleanConfig(cfg));
  const hasLocal = !!getLocalConfig();

  const set = (k) => (e) => { setCfg((c) => ({ ...c, [k]: e.target.value })); setTest(null); };

  function applyPaste() {
    const parsed = parseConfigText(paste);
    if (!Object.keys(parsed).length) {
      toast(t('set.pasteNone'), 'error');
      return;
    }
    setCfg((c) => ({ ...c, ...parsed }));
    setPaste('');
    setTest(null);
    toast(t('set.filled'), 'info');
  }

  async function runTest() {
    setTesting(true);
    setTest(null);
    try {
      const exists = await withTimeout(
        withSecondaryApp(({ db }) => getDoc(doc(db, 'meta', 'setup')).then((s) => s.exists()), cleanConfig(cfg)),
        12000,
      );
      setTest({ ok: true, msg: t(exists ? 'set.testOkAdmin' : 'set.testOkNoAdmin') });
    } catch (e) {
      setTest({ ok: false, msg: e.code === 'permission-denied' ? t('set.testDenied') : friendlyError(e) });
    } finally {
      setTesting(false);
    }
  }

  function onSave(e) {
    e.preventDefault();
    if (!valid) return;
    saveConfig(cfg);
    window.location.replace('/');
  }

  function onClear() {
    if (!window.confirm(t('set.clearConfirm'))) return;
    clearConfig();
    window.location.replace('/');
  }

  async function copyLink() {
    const link = encodeSetupLink(cfg);
    try {
      await navigator.clipboard.writeText(link);
      toast(t('set.linkCopied'));
    } catch {
      window.prompt(t('set.copyPrompt'), link);
    }
  }

  const body = (
    <div className="space-y-4">
      {fromLink && (
        <div className="rounded-lg bg-sky-50 p-3 text-sm text-sky-800 ring-1 ring-sky-200">
          {t('set.fromLink', { p: fromLink.projectId })}
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <h2 className="font-semibold">{t('set.quickPaste')}</h2>
        <p className="mb-3 text-sm text-slate-500">{t('set.quickPasteHint')}</p>
        <Textarea
          rows={4}
          dir="ltr"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder={'const firebaseConfig = {\n  apiKey: "...",\n  authDomain: "...",\n  ...\n};'}
          className="font-mono !text-xs !text-left"
        />
        <Button variant="secondary" className="mt-3" onClick={applyPaste} disabled={!paste.trim()}>
          {t('set.fill')}
        </Button>
      </Card>

      <Card className="p-4 sm:p-5">
        <form onSubmit={onSave} className="space-y-4">
          <h2 className="font-semibold">{t('set.credentials')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {CONFIG_FIELDS.map((f) => (
              <Field key={f.key} label={`${t(`set.f.${f.key}`)}${f.required ? ' *' : ''}`}>
                <Input
                  dir="ltr"
                  value={cfg[f.key] || ''}
                  onChange={set(f.key)}
                  required={f.required}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="font-mono !text-sm !text-left"
                />
              </Field>
            ))}
          </div>

          {test && (
            <div className={`rounded-lg p-3 text-sm ring-1 ${test.ok ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-red-50 text-red-700 ring-red-200'}`}>
              {test.msg}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button type="submit" disabled={!valid}>{t('set.saveConnect')}</Button>
            <Button variant="secondary" onClick={runTest} loading={testing} disabled={!valid}>{t('set.test')}</Button>
            {valid && (
              <Button variant="ghost" onClick={copyLink}>
                <Icon name="copy" className="h-4 w-4" /> {t('set.copyLink')}
              </Button>
            )}
            {hasLocal && <Button variant="ghost" className="text-red-600 sm:ms-auto" onClick={onClear}>{t('set.clear')}</Button>}
          </div>
          <p className="text-xs text-slate-500">{t('set.note')}</p>
        </form>
      </Card>

      <Card className="p-4 text-sm text-slate-600 sm:p-5">
        <h2 className="mb-2 font-semibold text-slate-800">{t('set.checklist')}</h2>
        <ol className="list-decimal space-y-1 ps-5">
          <li>{t('set.check1')}</li>
          <li>{t('set.check2')}</li>
          <li>{t('set.check3')}</li>
        </ol>
      </Card>
    </div>
  );

  if (!standalone) {
    return (
      <>
        <PageHeader title={t('set.title')} subtitle={t('set.connected', { p: activeConfig?.projectId || '—' })} />
        {body}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Brand />
          <div className="flex items-center gap-3">
            {isConfigured && onBack && (
              <button type="button" onClick={onBack} className="text-sm text-brand-700 hover:underline">{t('set.back')}</button>
            )}
            <LanguageSwitch className="bg-white" />
          </div>
        </div>
        <PageHeader title={t('set.setupTitle')} subtitle={t('set.setupSub')} />
        {body}
      </div>
    </div>
  );
}
