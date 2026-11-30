import { Icon, Select } from './ui';
import { useI18n } from '../lib/i18n';

export const PAGE_SIZES = [10, 20, 50];

export default function Pagination({ p, onPageSize }) {
  const { t } = useI18n();
  const { page, pageSize, total, hasNext, next, prev, loading, docs } = p;
  const from = docs.length ? page * pageSize + 1 : 0;
  const to = page * pageSize + docs.length;
  const pages = total != null ? Math.max(1, Math.ceil(total / pageSize)) : null;

  return (
    <div className="mt-4 flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <span>
          {t('pg.range', { from, to })}
          {total != null && <> {t('pg.of')} <b>{total}</b></>}
        </span>
        <Select
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
          className="!w-auto !py-1.5"
          aria-label={t('pg.rows')}
        >
          {PAGE_SIZES.map((s) => <option key={s} value={s}>{t('pg.perPage', { n: s })}</option>)}
        </Select>
      </div>
      <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
        <button
          type="button"
          onClick={prev}
          disabled={page === 0 || loading}
          className="inline-flex h-10 items-center gap-1 rounded-lg bg-white px-3 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-40"
        >
          <Icon name="chevronLeft" className="h-4 w-4 rtl:rotate-180" /> {t('pg.prev')}
        </button>
        <span className="px-2 text-sm text-slate-600">
          {t('pg.page')} <b>{page + 1}</b>{pages && <> {t('pg.of')} {pages}</>}
        </span>
        <button
          type="button"
          onClick={next}
          disabled={!hasNext || loading}
          className="inline-flex h-10 items-center gap-1 rounded-lg bg-white px-3 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-40"
        >
          {t('pg.next')} <Icon name="chevronRight" className="h-4 w-4 rtl:rotate-180" />
        </button>
      </div>
    </div>
  );
}
