import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Timestamp, addDoc, collection, count, deleteDoc, doc, getAggregateFromServer, getDoc, getDocs, orderBy, query,
  serverTimestamp, sum, updateDoc, where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { usePaginatedQuery } from '../lib/hooks';
import {
  AppError, CURRENCIES, formatDate, formatMoney, friendlyError, fromInputDate, toInputDate,
} from '../lib/utils';
import { useI18n } from '../lib/i18n';
import {
  Button, Card, CurrencyBadge, EmptyState, ErrorBox, Field, Icon, IconButton, Input, Modal, PageHeader, Select, Spinner, Textarea,
} from '../components/ui';
import Pagination from '../components/Pagination';
import PersonPicker from '../components/PersonPicker';
import { useToast } from '../components/Toast';

function buildFilters({ person, currency, from, to }) {
  const c = [];
  if (person) c.push(where('personId', '==', person.id));
  if (currency) c.push(where('currency', '==', currency));
  if (from) c.push(where('date', '>=', Timestamp.fromDate(fromInputDate(from))));
  if (to) c.push(where('date', '<', Timestamp.fromDate(fromInputDate(to, 1))));
  return c;
}

export default function Records() {
  const { profile, isAdmin } = useAuth();
  const { t } = useI18n();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [person, setPerson] = useState(null);
  const [currency, setCurrency] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [totalsTick, setTotalsTick] = useState(0);
  const filters = { person, currency, from, to };
  const filterKey = JSON.stringify({ p: person?.id, currency, from, to });

  const p = usePaginatedQuery(
    'records',
    () => [...buildFilters(filters), orderBy('date', 'desc')],
    filterKey,
    pageSize,
  );

  // Totals per currency for the current filters
  const [totals, setTotals] = useState(null);
  const [totalsError, setTotalsError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setTotals(null);
    setTotalsError(null);
    // For a specific person, always show all three currencies (ignore the currency filter)
    const allCurrencies = !!person || !currency;
    const base = buildFilters(person ? { ...filters, currency: '' } : filters);
    const codes = allCurrencies ? CURRENCIES.map((c) => c.code) : [currency];

    // 1) Fast path: server-side aggregation (sum + count per currency)
    const viaAggregation = () => Promise.all(codes.map((code) => {
      const parts = allCurrencies ? [...base, where('currency', '==', code)] : base;
      return getAggregateFromServer(query(collection(db, 'records'), ...parts), { total: sum('amount'), n: count() })
        .then((r) => ({ code, total: r.data().total || 0, n: r.data().n }));
    }));

    // 2) Fallback: read the matching records and add them up here
    const viaDocuments = async () => {
      const snap = await getDocs(query(collection(db, 'records'), ...base));
      const acc = Object.fromEntries(codes.map((c) => [c, { code: c, total: 0, n: 0 }]));
      snap.forEach((d) => {
        const r = d.data();
        if (acc[r.currency]) {
          acc[r.currency].total += Number(r.amount) || 0;
          acc[r.currency].n += 1;
        }
      });
      return codes.map((c) => ({ ...acc[c], total: Math.round(acc[c].total * 1000) / 1000 }));
    };

    viaAggregation()
      .catch((e) => {
        console.warn('Aggregation failed, summing records instead:', e);
        return viaDocuments();
      })
      .then((r) => !cancelled && setTotals(r))
      .catch((e) => {
        console.error('Totals failed:', e);
        if (!cancelled) { setTotals([]); setTotalsError(e); }
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, totalsTick]);

  // Deep link from the persons page: /records?person=ID[&new=1]
  useEffect(() => {
    const id = params.get('person');
    if (!id) return;
    const openNew = params.get('new') === '1';
    setParams({}, { replace: true });
    getDoc(doc(db, 'persons', id)).then((s) => {
      if (!s.exists()) return;
      const pr = { id: s.id, name: s.data().name, defaultCurrency: s.data().defaultCurrency };
      setPerson(pr);
      if (openNew) openCreate(pr);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  function openCreate(pr = person) {
    setFormError(null);
    setModal({
      mode: 'create',
      data: { person: pr || null, amount: '', currency: pr?.defaultCurrency || 'ILS', date: toInputDate(new Date()), notes: '' },
    });
  }
  function openEdit(r) {
    setFormError(null);
    setModal({
      mode: 'edit',
      data: {
        id: r.id,
        person: { id: r.personId, name: r.personName },
        amount: String(r.amount),
        currency: r.currency,
        date: toInputDate(r.date),
        notes: r.notes || '',
      },
    });
  }
  const setField = (k, v) => setModal((m) => ({ ...m, data: { ...m.data, [k]: v } }));

  function onPickPerson(pr) {
    setModal((m) => ({
      ...m,
      data: { ...m.data, person: pr, currency: pr && m.mode === 'create' ? pr.defaultCurrency || m.data.currency : m.data.currency },
    }));
  }

  async function onSave(e) {
    e.preventDefault();
    const d = modal.data;
    setSaving(true);
    setFormError(null);
    try {
      if (!d.person) throw new AppError('rec.personRequired');
      const amount = Math.round(Number(String(d.amount).replace(',', '.')) * 1000) / 1000;
      if (!Number.isFinite(amount) || amount <= 0) throw new AppError('rec.amountInvalid');
      if (!d.date) throw new AppError('rec.dateRequired');
      const fields = {
        personId: d.person.id,
        personName: d.person.name,
        amount,
        currency: d.currency,
        date: Timestamp.fromDate(fromInputDate(d.date)),
        notes: d.notes.trim(),
      };
      if (modal.mode === 'create') {
        await addDoc(collection(db, 'records'), {
          ...fields, createdAt: serverTimestamp(), createdBy: profile.id, createdByName: profile.name,
        });
        toast(t('rec.added'));
        p.reset();
      } else {
        await updateDoc(doc(db, 'records', d.id), {
          ...fields, updatedAt: serverTimestamp(), updatedBy: profile.id,
        });
        toast(t('rec.updated'));
        p.reload();
      }
      setTotalsTick((x) => x + 1);
      setModal(null);
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(r) {
    if (!window.confirm(t('rec.confirmDelete', { amount: formatMoney(r.amount, r.currency), name: r.personName }))) return;
    try {
      await deleteDoc(doc(db, 'records', r.id));
      toast(t('rec.deleted'));
      p.reload();
      setTotalsTick((x) => x + 1);
    } catch (err) {
      toast(friendlyError(err), 'error');
    }
  }

  const hasFilters = person || currency || from || to;
  function clearFilters() { setPerson(null); setCurrency(''); setFrom(''); setTo(''); }

  const actions = (r) => (
    <div className="flex items-center justify-end gap-1">
      <IconButton title={t('c.edit')} onClick={() => openEdit(r)}><Icon name="edit" /></IconButton>
      {isAdmin && <IconButton title={t('c.delete')} onClick={() => onDelete(r)} className="hover:!text-red-600"><Icon name="trash" /></IconButton>}
    </div>
  );

  return (
    <>
      <PageHeader
        title={t('rec.title')}
        subtitle={t('rec.sub')}
        action={<Button onClick={() => openCreate()}><Icon name="plus" className="h-4 w-4" /><span className="hidden sm:inline">{t('rec.add')}</span></Button>}
      />

      <Card className="mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <PersonPicker value={person} onChange={setPerson} placeholder={t('rec.filterPerson')} />
        <Select value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label={t('c.currency')}>
          <option value="">{t('c.allCurrencies')}</option>
          {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {t(`cur.${c.code}`)}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-2">
          <label className="relative block">
            <span className="pointer-events-none absolute -top-2 start-2 bg-white px-1 text-[11px] text-slate-500">{t('rec.from')}</span>
            <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="relative block">
            <span className="pointer-events-none absolute -top-2 start-2 bg-white px-1 text-[11px] text-slate-500">{t('rec.to')}</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="justify-self-start text-sm font-medium text-brand-700 hover:underline sm:col-span-2 lg:col-span-4">
            {t('c.clearFilters')}
          </button>
        )}
      </Card>

      {/* Totals */}
      <div className="mb-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          {person ? t('rec.totalsFor', { name: person.name }) : t('rec.totals')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {totals === null ? (
            <Card className="col-span-3 flex justify-center p-4 text-brand-700"><Spinner className="h-5 w-5" /></Card>
          ) : totals.map((x) => (
            <Card key={x.code} className="p-3">
              <div className="flex items-center justify-between gap-1">
                <CurrencyBadge code={x.code} />
                <span className="text-[11px] text-slate-500">{t('rec.count', { n: x.n })}</span>
              </div>
              <p className="mt-1.5 truncate text-base font-bold sm:text-lg" dir="ltr" style={{ textAlign: 'start' }}>
                {formatMoney(x.total, x.code)}
              </p>
            </Card>
          ))}
        </div>
        {totalsError && <div className="mt-2"><ErrorBox error={totalsError} /></div>}
      </div>

      <ErrorBox error={p.error} />

      {p.loading ? (
        <div className="flex justify-center py-16 text-brand-700"><Spinner /></div>
      ) : !p.error && p.docs.length === 0 ? (
        <EmptyState title={t('rec.none')} text={t(hasFilters ? 'c.tryFilters' : 'rec.noneHint')} />
      ) : !p.error && (
        <>
          <div className="space-y-2 md:hidden">
            {p.docs.map((r) => (
              <Card key={r.id} className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.personName}</p>
                    <p className="font-mono text-xs text-slate-500">{r.personId}</p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p className="font-bold text-brand-800"><bdi dir="ltr">{formatMoney(r.amount, r.currency)}</bdi></p>
                    <p className="text-xs text-slate-500">{formatDate(r.date)}</p>
                  </div>
                </div>
                {r.notes && <p className="mt-1.5 text-sm text-slate-600">{r.notes}</p>}
                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5">
                  <span className="truncate text-xs text-slate-400">{t('rec.by')} {r.createdByName}</span>
                  {actions(r)}
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-start text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-start">{t('c.date')}</th>
                  <th className="px-4 py-3 text-start">{t('rec.person')}</th>
                  <th className="px-4 py-3 text-start">{t('c.amount')}</th>
                  <th className="px-4 py-3 text-start">{t('c.currency')}</th>
                  <th className="px-4 py-3 text-start">{t('c.notes')}</th>
                  <th className="px-4 py-3 text-start">{t('rec.by')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {p.docs.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-4 py-2.5">{formatDate(r.date)}</td>
                    <td className="px-4 py-2.5">
                      <p className="font-medium">{r.personName}</p>
                      <p className="font-mono text-xs text-slate-500">{r.personId}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-semibold"><bdi dir="ltr">{formatMoney(r.amount, r.currency)}</bdi></td>
                    <td className="px-4 py-2.5"><CurrencyBadge code={r.currency} /></td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-slate-600">{r.notes || '—'}</td>
                    <td className="px-4 py-2.5 text-slate-500">{r.createdByName}</td>
                    <td className="px-4 py-1.5">{actions(r)}</td>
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
        title={t(modal?.mode === 'create' ? 'rec.addTitle' : 'rec.editTitle')}
        onClose={() => !saving && setModal(null)}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('c.cancel')}</Button>
            <Button type="submit" form="record-form" loading={saving}>{t('c.save')}</Button>
          </>
        )}
      >
        {modal && (
          <form id="record-form" onSubmit={onSave} className="space-y-4">
            <Field label={t('rec.person')}>
              <PersonPicker value={modal.data.person} onChange={onPickPerson} autoFocus={!modal.data.person} />
            </Field>
            <Field label={t('c.amount')}>
              <Input
                type="number"
                inputMode="decimal"
                step="0.001"
                min="0"
                dir="ltr"
                value={modal.data.amount}
                onChange={(e) => setField('amount', e.target.value)}
                required
                className="!text-lg font-semibold"
                autoFocus={!!modal.data.person}
              />
            </Field>
            <Field label={t('c.currency')}>
              <div className="grid grid-cols-3 gap-2">
                {CURRENCIES.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setField('currency', c.code)}
                    className={`rounded-lg px-2 py-2.5 text-sm font-semibold ring-1 transition ${
                      modal.data.currency === c.code ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-slate-700 ring-slate-300'
                    }`}
                  >
                    <span className="block">{c.symbol} {c.code}</span>
                    <span className="block text-[11px] font-normal opacity-80">{t(`cur.${c.code}`)}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t('c.date')}>
              <Input type="date" value={modal.data.date} onChange={(e) => setField('date', e.target.value)} required />
            </Field>
            <Field label={`${t('c.notes')} ${t('c.optional')}`}>
              <Textarea rows={2} value={modal.data.notes} onChange={(e) => setField('notes', e.target.value)} />
            </Field>
            <ErrorBox error={formError} />
          </form>
        )}
      </Modal>
    </>
  );
}
