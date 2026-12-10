'use client';
import { useActionState } from 'react';
import { generateCodesAction, importCsvAction, type CodesState, type ImportState } from '@/app/2027/admin/actions';

export function ImportForm() {
  const [s, action, pending] = useActionState<ImportState, FormData>(importCsvAction, {});
  return (
    <form action={action} className="pb-form">
      <label>Selar sales export (.csv)
        <input type="file" name="file" accept=".csv,text/csv" required />
      </label>
      <button className="pb-btn pb-btn--ink" disabled={pending}>{pending ? 'Importing…' : 'Import buyers'}</button>
      {s.error && <p className="pb-error" role="alert">{s.error}</p>}
      {s.imported !== undefined && <p className="pb-notice" role="status"><strong>{s.imported}</strong> buyer{s.imported === 1 ? '' : 's'} imported or updated.</p>}
      {!!s.skipped?.length && (
        <details className="pb-more" open={s.imported === undefined}>
          <summary>{s.skipped.length} row{s.skipped.length === 1 ? '' : 's'} skipped</summary>
          <ul className="pb-fine">{s.skipped.slice(0, 50).map((k, i) => <li key={i}>Line {k.line}: {k.reason}</li>)}</ul>
        </details>
      )}
      {s.headers && s.error && <p className="pb-fine">Columns found: {s.headers.join(', ') || 'none'}</p>}
    </form>
  );
}

export function CodesForm() {
  const [s, action, pending] = useActionState<CodesState, FormData>(generateCodesAction, {});
  return (
    <form action={action} className="pb-form">
      <label>How many codes?
        <input type="number" name="count" min={1} max={50} defaultValue={1} inputMode="numeric" />
      </label>
      <button className="pb-btn pb-btn--ink" disabled={pending}>{pending ? 'Generating…' : 'Generate codes'}</button>
      {s.error && <p className="pb-error" role="alert">{s.error}</p>}
      {!!s.codes?.length && (
        <div className="pb-notice" role="status">
          <p><strong>Copy these now.</strong> Only a hash is stored, so they cannot be shown again.</p>
          <textarea readOnly rows={Math.min(s.codes.length, 10) + 1} value={s.codes.join('\n')} onFocus={e => e.currentTarget.select()} aria-label="Generated codes" />
        </div>
      )}
    </form>
  );
}
