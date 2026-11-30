import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, where, writeBatch, deleteDoc,
  updateDoc, startAfter,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useDebounce, usePaginatedQuery } from '../lib/hooks';
import {
  AppError, CURRENCIES, buildKeywords, formatDate, friendlyError, normalizeSearch,
} from '../lib/utils';
import { useI18n } from '../lib/i18n';
import {
  Button, Card, CurrencyBadge, EmptyState, ErrorBox, Field, Icon, IconButton, Input, Modal, PageHeader, Select, Spinner, Textarea,
} from '../components/ui';
import Pagination from '../components/Pagination';
import { useToast } from '../components/Toast';

const EMPTY = { idNumber: '', name: '', defaultCurrency: 'ILS', phone: '', notes: '' };
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;

/** Keep the denormalized person name on records in sync after a rename. */
async function renamePersonInRecords(personId, name) {
  let last = null;
  for (;;) {
    const parts = [where('personId', '==', personId), limit(400)];
    if (last) parts.push(startAfter(last));
    const snap = await getDocs(query(collection(db, 'records'), ...parts));
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.update(d.ref, { personName: name }));
    await batch.commit();
    if (snap.size < 400) return;
    last = snap.docs[snap.docs.length - 1];
  }
}

export default function Persons() {
  const { profile, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [searchBy, setSearchBy] = useState('name');
  const [currency, setCurrency] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const debounced = useDebounce(search);
  const term = searchBy === 'name' ? normalizeSearch(debounced) : debounced.trim();

  const p = usePaginatedQuery(
    'persons',
    () => {
      const c = [];
      if (currency) c.push(where('defaultCurrency', '==', currency));
      if (term && searchBy === 'name') {
        c.push(where('keywords', 'array-contains', term), orderBy('nameLower'));
      } else if (term && searchBy === 'id') {
        c.push(where('idNumber', '>=', term), where('idNumber', '<=', `${term}`), orderBy('idNumber'));
      } else {
        c.push(orderBy('nameLower'));
      }
      return c;
    },
    JSON.stringify({ currency, term, searchBy }),
    pageSize,
  );

  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  function openCreate() { setFormError(''); setModal({ mode: 'create', data: { ...EMPTY } }); }
  function openEdit(x) { setFormError(''); setModal({ mode: 'edit', data: { ...EMPTY, ...x }, originalName: x.name }); }
  const setField = (k) => (e) => setModal((m) => ({ ...m, data: { ...m.data, [k]: e.target.value } }));

  async function onSave(e) {
    e.preventDefault();
    const d = modal.data;
    const idNumber = d.idNumber.trim();
    const name = d.name.trim().replace(/\s+/g, ' ');
    setSaving(true);
    setFormError('');
    try {
      if (!ID_RE.test(idNumber)) throw new AppError('persons.idInvalid');
      if (!name) throw new AppError('err.nameRequired');
      const fields = {
        name,
        nameLower: normalizeSearch(name),
        keywords: buildKeywords(name),
        defaultCurrency: d.defaultCurrency,
        phone: d.phone.trim(),
        notes: d.notes.trim(),
      };
      if (modal.mode === 'create') {
        const ref = doc(db, 'persons', idNumber);
        await runTransaction(db, async (tx) => {
          const existing = await tx.get(ref);
          if (existing.exists()) throw new AppError('persons.idExists', { id: idNumber, name: existing.data().name });
          tx.set(ref, { ...fields, idNumber, createdAt: serverTimestamp(), createdBy: profile.id });
        });
        toast(t('persons.added'));
        p.reset();
      } else {
        await updateDoc(doc(db, 'persons', d.id), { ...fields, updatedAt: serverTimestamp(), updatedBy: profile.id });
        if (name !== modal.originalName) await renamePersonInRecords(d.id, name);
        toast(t('persons.updated'));
        p.reload();
      }
      setModal(null);
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(x) {
    try {
      const has = await getDocs(query(collection(db, 'records'), where('personId', '==', x.id), limit(1)));
      if (!has.empty) {
        toast(t('persons.hasRecords'), 'error');
        return;
      }
      if (!window.confirm(t('persons.confirmDelete', { name: x.name, id: x.idNumber }))) return;
      await deleteDoc(doc(db, 'persons', x.id));
      toast(t('persons.deleted'));
      p.reload();
    } catch (err) {
      toast(friendlyError(err), 'error');
    }
  }

  const actions = (x) => (
    <div className="flex items-center justify-end gap-1">
      <IconButton title={t('persons.addRecord')} onClick={() => navigate(`/records?person=${encodeURIComponent(x.id)}&new=1`)} className="hover:!text-brand-700">
        <Icon name="plus" />
      </IconButton>
      <IconButton title={t('persons.viewRecords')} onClick={() => navigate(`/records?person=${encodeURIComponent(x.id)}`)}><Icon name="list" /></IconButton>
      <IconButton title={t('c.edit')} onClick={() => openEdit(x)}><Icon name="edit" /></IconButton>
      {isAdmin && <IconButton title={t('c.delete')} onClick={() => onDelete(x)} className="hover:!text-red-600"><Icon name="trash" /></IconButton>}
    </div>
  );

  return (
    <>
      <PageHeader
        title={t('persons.title')}
        subtitle={t('persons.sub')}
        action={<Button onClick={openCreate}><Icon name="plus" className="h-4 w-4" /><span className="hidden sm:inline">{t('persons.add')}</span></Button>}
      />

      <Card className="mb-4 grid gap-3 p-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(searchBy === 'name' ? 'persons.searchName' : 'persons.searchId')}
            className="ps-9"
            type="search"
            inputMode={searchBy === 'id' ? 'numeric' : 'text'}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:contents">
          <Select value={searchBy} onChange={(e) => setSearchBy(e.target.value)} aria-label={t('persons.byName')}>
            <option value="name">{t('persons.byName')}</option>
            <option value="id">{t('persons.byId')}</option>
          </Select>
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label={t('c.currency')}>
            <option value="">{t('c.allCurrencies')}</option>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {t(`cur.${c.code}`)}</option>)}
          </Select>
        </div>
      </Card>

      <ErrorBox error={p.error} />

      {p.loading ? (
        <div className="flex justify-center py-16 text-brand-700"><Spinner /></div>
      ) : !p.error && p.docs.length === 0 ? (
        <EmptyState title={t('persons.none')} text={t(term || currency ? 'c.tryFilters' : 'persons.noneHint')} />
      ) : !p.error && (
        <>
          <div className="space-y-2 md:hidden">
            {p.docs.map((x) => (
              <Card key={x.id} className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{x.name}</p>
                    <p className="text-sm text-slate-500">{t('c.id')}: <span className="font-mono">{x.idNumber}</span></p>
                    {x.phone && <p className="text-sm text-slate-500"><bdi dir="ltr">{x.phone}</bdi></p>}
                    <div className="mt-2"><CurrencyBadge code={x.defaultCurrency} /></div>
                  </div>
                </div>
                <div className="mt-2 border-t border-slate-100 pt-2">{actions(x)}</div>
              </Card>
            ))}
          </div>

          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-start text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-start">{t('c.id')}</th>
                  <th className="px-4 py-3 text-start">{t('c.name')}</th>
                  <th className="px-4 py-3 text-start">{t('c.currency')}</th>
                  <th className="px-4 py-3 text-start">{t('c.phone')}</th>
                  <th className="px-4 py-3 text-start">{t('c.added')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {p.docs.map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-2.5 font-mono">{x.idNumber}</td>
                    <td className="px-4 py-2.5 font-medium">
                      {x.name}
                      {x.notes && <p className="max-w-xs truncate text-xs font-normal text-slate-500">{x.notes}</p>}
                    </td>
                    <td className="px-4 py-2.5"><CurrencyBadge code={x.defaultCurrency} /></td>
                    <td className="px-4 py-2.5"><bdi dir="ltr">{x.phone || '—'}</bdi></td>
                    <td className="px-4 py-2.5">{formatDate(x.createdAt)}</td>
                    <td className="px-4 py-1.5">{actions(x)}</td>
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
        title={t(modal?.mode === 'create' ? 'persons.addTitle' : 'persons.editTitle')}
        onClose={() => !saving && setModal(null)}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('c.cancel')}</Button>
            <Button type="submit" form="person-form" loading={saving}>{t('c.save')}</Button>
          </>
        )}
      >
        {modal && (
          <form id="person-form" onSubmit={onSave} className="space-y-4">
            <Field label={t('persons.idNumber')} hint={t(modal.mode === 'edit' ? 'persons.idLocked' : 'persons.idHint')}>
              <Input value={modal.data.idNumber} onChange={setField('idNumber')} required disabled={modal.mode === 'edit'} autoFocus={modal.mode === 'create'} className="font-mono" />
            </Field>
            <Field label={t('c.fullName')}>
              <Input value={modal.data.name} onChange={setField('name')} required autoFocus={modal.mode === 'edit'} />
            </Field>
            <Field label={t('persons.defaultCurrency')}>
              <div className="grid grid-cols-3 gap-2">
                {CURRENCIES.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setModal((m) => ({ ...m, data: { ...m.data, defaultCurrency: c.code } }))}
                    className={`rounded-lg px-2 py-2.5 text-sm font-semibold ring-1 transition ${
                      modal.data.defaultCurrency === c.code ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-slate-700 ring-slate-300'
                    }`}
                  >
                    <span className="block">{c.symbol} {c.code}</span>
                    <span className="block text-[11px] font-normal opacity-80">{t(`cur.${c.code}`)}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Field label={`${t('c.phone')} ${t('c.optional')}`}>
              <Input type="tel" dir="ltr" value={modal.data.phone} onChange={setField('phone')} inputMode="tel" />
            </Field>
            <Field label={`${t('c.notes')} ${t('c.optional')}`}>
              <Textarea rows={2} value={modal.data.notes} onChange={setField('notes')} />
            </Field>
            <ErrorBox error={formError} />
          </form>
        )}
      </Modal>
    </>
  );
}
