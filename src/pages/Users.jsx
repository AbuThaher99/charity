import { useState } from 'react';
import {
  doc, setDoc, updateDoc, where, orderBy, serverTimestamp,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth, db, withSecondaryApp } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useDebounce, usePaginatedQuery } from '../lib/hooks';
import {
  AppError, ROLES, buildKeywords, formatDate, friendlyError, normalizeSearch, roleLabel,
} from '../lib/utils';
import { useI18n } from '../lib/i18n';
import {
  Badge, Button, Card, EmptyState, ErrorBox, Field, Icon, IconButton, Input, Modal, PageHeader, Select, Spinner,
} from '../components/ui';
import Pagination from '../components/Pagination';
import { useToast } from '../components/Toast';

const EMPTY = { name: '', email: '', password: '', role: 'member' };

export default function Users() {
  const { profile } = useAuth();
  const toast = useToast();
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const term = normalizeSearch(useDebounce(search));

  const p = usePaginatedQuery(
    'users',
    () => {
      const c = [];
      if (role) c.push(where('role', '==', role));
      if (status) c.push(where('active', '==', status === 'active'));
      if (term) c.push(where('keywords', 'array-contains', term));
      c.push(orderBy('nameLower'));
      return c;
    },
    JSON.stringify({ role, status, term }),
    pageSize,
  );

  const [modal, setModal] = useState(null); // {mode:'create'|'edit', data}
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  function openCreate() { setFormError(''); setModal({ mode: 'create', data: { ...EMPTY } }); }
  function openEdit(u) { setFormError(''); setModal({ mode: 'edit', data: { ...u, password: '' } }); }
  const setField = (k) => (e) => setModal((m) => ({ ...m, data: { ...m.data, [k]: e.target.value } }));

  async function onSave(e) {
    e.preventDefault();
    const d = modal.data;
    setSaving(true);
    setFormError('');
    try {
      if (!d.name.trim()) throw new AppError('err.nameRequired');
      if (modal.mode === 'create') {
        // Create the auth account in an isolated app so the admin stays signed in
        const uid = await withSecondaryApp(async ({ auth: secAuth }) => {
          const cred = await createUserWithEmailAndPassword(secAuth, d.email.trim(), d.password);
          return cred.user.uid;
        });
        await setDoc(doc(db, 'users', uid), {
          name: d.name.trim(),
          nameLower: normalizeSearch(d.name),
          email: d.email.trim().toLowerCase(),
          keywords: buildKeywords(d.name, d.email),
          role: d.role,
          active: true,
          createdAt: serverTimestamp(),
          createdBy: profile.id,
        });
        toast(t('users.created'));
        p.reset();
      } else {
        await updateDoc(doc(db, 'users', d.id), {
          name: d.name.trim(),
          nameLower: normalizeSearch(d.name),
          keywords: buildKeywords(d.name, d.email),
          role: d.id === profile.id ? profile.role : d.role,
          updatedAt: serverTimestamp(),
          updatedBy: profile.id,
        });
        toast(t('users.updated'));
        p.reload();
      }
      setModal(null);
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u) {
    if (u.id === profile.id) return;
    if (!window.confirm(t(u.active ? 'users.confirmDeactivate' : 'users.confirmActivate', { name: u.name }))) return;
    try {
      await updateDoc(doc(db, 'users', u.id), { active: !u.active, updatedAt: serverTimestamp(), updatedBy: profile.id });
      toast(t(u.active ? 'users.deactivated' : 'users.activated'));
      p.reload();
    } catch (err) {
      toast(friendlyError(err), 'error');
    }
  }

  async function resetPassword(u) {
    if (!window.confirm(t('users.confirmReset', { email: u.email }))) return;
    try {
      await sendPasswordResetEmail(auth, u.email);
      toast(t('users.resetSent'));
    } catch (err) {
      toast(friendlyError(err), 'error');
    }
  }

  const actions = (u) => (
    <div className="flex items-center justify-end gap-1">
      <IconButton title={t('c.edit')} onClick={() => openEdit(u)}><Icon name="edit" /></IconButton>
      <IconButton title={t('users.reset')} onClick={() => resetPassword(u)}><Icon name="key" /></IconButton>
      <IconButton
        title={t(u.active ? 'users.deactivate' : 'users.activate')}
        onClick={() => toggleActive(u)}
        disabled={u.id === profile.id}
        className={u.active ? 'hover:!text-red-600' : 'hover:!text-emerald-600'}
      >
        <Icon name="power" />
      </IconButton>
    </div>
  );

  return (
    <>
      <PageHeader
        title={t('users.title')}
        subtitle={t('users.sub')}
        action={<Button onClick={openCreate}><Icon name="plus" className="h-4 w-4" /><span className="hidden sm:inline">{t('users.add')}</span></Button>}
      />

      <Card className="mb-4 grid gap-3 p-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('users.search')} className="ps-9" type="search" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:contents">
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label={t('c.role')}>
            <option value="">{t('c.allRoles')}</option>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{roleLabel(r.value)}</option>)}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('c.status')}>
            <option value="">{t('c.allStatuses')}</option>
            <option value="active">{t('c.active')}</option>
            <option value="inactive">{t('c.inactive')}</option>
          </Select>
        </div>
      </Card>

      <ErrorBox error={p.error} />

      {p.loading ? (
        <div className="flex justify-center py-16 text-brand-700"><Spinner /></div>
      ) : !p.error && p.docs.length === 0 ? (
        <EmptyState title={t('users.none')} text={t(term || role || status ? 'c.tryFilters' : 'users.noneHint')} />
      ) : !p.error && (
        <>
          {/* Mobile cards */}
          <div className="space-y-2 md:hidden">
            {p.docs.map((u) => (
              <Card key={u.id} className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{u.name} {u.id === profile.id && <span className="text-xs text-slate-400">{t('c.you')}</span>}</p>
                    <p className="truncate text-sm text-slate-500">{u.email}</p>
                    <div className="mt-2 flex gap-1.5">
                      <Badge color={u.role === 'admin' ? 'violet' : 'slate'}>{roleLabel(u.role)}</Badge>
                      <Badge color={u.active ? 'green' : 'red'}>{t(u.active ? 'c.active' : 'c.inactive')}</Badge>
                    </div>
                  </div>
                  {actions(u)}
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-start text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-start">{t('c.name')}</th>
                  <th className="px-4 py-3 text-start">{t('c.email')}</th>
                  <th className="px-4 py-3 text-start">{t('c.role')}</th>
                  <th className="px-4 py-3 text-start">{t('c.status')}</th>
                  <th className="px-4 py-3 text-start">{t('c.created')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {p.docs.map((u) => (
                  <tr key={u.id} className={u.active ? '' : 'bg-slate-50/60 text-slate-500'}>
                    <td className="px-4 py-2.5 font-medium">{u.name} {u.id === profile.id && <span className="text-xs text-slate-400">{t('c.you')}</span>}</td>
                    <td className="px-4 py-2.5">{u.email}</td>
                    <td className="px-4 py-2.5"><Badge color={u.role === 'admin' ? 'violet' : 'slate'}>{roleLabel(u.role)}</Badge></td>
                    <td className="px-4 py-2.5"><Badge color={u.active ? 'green' : 'red'}>{t(u.active ? 'c.active' : 'c.inactive')}</Badge></td>
                    <td className="px-4 py-2.5">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-1.5">{actions(u)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      {!p.error && <Pagination p={p} onPageSize={setPageSize} />}

      <Modal
        open={!!modal}
        title={t(modal?.mode === 'create' ? 'users.add' : 'users.edit')}
        onClose={() => !saving && setModal(null)}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('c.cancel')}</Button>
            <Button type="submit" form="user-form" loading={saving}>{t('c.save')}</Button>
          </>
        )}
      >
        {modal && (
          <form id="user-form" onSubmit={onSave} className="space-y-4">
            <Field label={t('c.fullName')}>
              <Input value={modal.data.name} onChange={setField('name')} required autoFocus />
            </Field>
            <Field label={t('c.email')} hint={modal.mode === 'edit' ? t('users.emailLocked') : undefined}>
              <Input type="email" dir="ltr" value={modal.data.email} onChange={setField('email')} required disabled={modal.mode === 'edit'} inputMode="email" />
            </Field>
            {modal.mode === 'create' && (
              <Field label={t('c.password')} hint={t('users.passwordHint')}>
                <Input type="password" dir="ltr" value={modal.data.password} onChange={setField('password')} required minLength={6} autoComplete="new-password" />
              </Field>
            )}
            <Field label={t('c.role')} hint={modal.data.id === profile.id ? t('users.ownRole') : undefined}>
              <Select value={modal.data.role} onChange={setField('role')} disabled={modal.data.id === profile.id}>
                {ROLES.map((r) => <option key={r.value} value={r.value}>{roleLabel(r.value)}</option>)}
              </Select>
            </Field>
            <ErrorBox error={formError} />
          </form>
        )}
      </Modal>
    </>
  );
}
