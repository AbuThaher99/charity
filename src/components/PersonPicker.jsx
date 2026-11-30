import { useEffect, useRef, useState } from 'react';
import {
  collection, getDocs, limit, orderBy, query, where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useDebounce } from '../lib/hooks';
import { normalizeSearch } from '../lib/utils';
import { CurrencyBadge, Icon, Input, Spinner } from './ui';
import { useI18n } from '../lib/i18n';

/**
 * Searchable person selector (by name words or ID prefix).
 * value: { id, name, defaultCurrency } | null
 */
export default function PersonPicker({ value, onChange, placeholder, autoFocus, required }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounced = useDebounce(text, 300);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    const term = normalizeSearch(debounced);
    const raw = debounced.trim();
    setLoading(true);
    const col = collection(db, 'persons');
    const queries = [
      term
        ? query(col, where('keywords', 'array-contains', term), orderBy('nameLower'), limit(8))
        : query(col, orderBy('nameLower'), limit(8)),
    ];
    if (raw) queries.push(query(col, where('idNumber', '>=', raw), where('idNumber', '<=', `${raw}`), orderBy('idNumber'), limit(5)));
    Promise.all(queries.map((q) => getDocs(q)))
      .then((snaps) => {
        if (cancelled) return;
        const map = new Map();
        snaps.forEach((s) => s.docs.forEach((d) => map.set(d.id, { id: d.id, ...d.data() })));
        setResults([...map.values()]);
      })
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [debounced, open]);

  useEffect(() => {
    const onDoc = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('touchstart', onDoc);
    };
  }, []);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 ring-1 ring-brand-500/40">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-800">{value.name}</p>
          <p className="font-mono text-xs text-slate-500">{value.id}</p>
        </div>
        <button type="button" onClick={() => { onChange(null); setText(''); setOpen(true); }} className="rounded-md p-1 text-slate-500 hover:bg-white" aria-label={t('picker.clear')}>
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="relative">
      <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input
        value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder || t('picker.placeholder')}
        className="ps-9"
        autoFocus={autoFocus}
        required={required}
        autoComplete="off"
      />
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg bg-white shadow-lg ring-1 ring-slate-200">
          {loading ? (
            <div className="flex justify-center p-4 text-brand-700"><Spinner className="h-5 w-5" /></div>
          ) : results.length === 0 ? (
            <p className="p-3 text-sm text-slate-500">{t('picker.none')}</p>
          ) : results.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => { onChange({ id: r.id, name: r.name, defaultCurrency: r.defaultCurrency }); setOpen(false); setText(''); }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-start hover:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{r.name}</span>
                <span className="block font-mono text-xs text-slate-500">{r.idNumber}</span>
              </span>
              <CurrencyBadge code={r.defaultCurrency} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
