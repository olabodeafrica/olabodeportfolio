'use server';

import { isAdmin } from '@/lib/admin-auth';
import { generateCode, hashCode } from '@/lib/playbook/codes';
import { parseSelarCsv } from '@/lib/playbook/csv';
import { pbAdminClient, pbUserClient } from '@/lib/playbook/db';
import { logSync } from '@/lib/playbook/sales';

export type ImportState = { error?: string; imported?: number; skipped?: { line: number; reason: string }[]; headers?: string[] };
export type CodesState = { error?: string; codes?: string[] };

// Every action re-checks the admin, because the page guard alone does not protect a server action.
async function requireAdmin(): Promise<boolean> {
  const { data: { user } } = await (await pbUserClient()).auth.getUser();
  return isAdmin(user);
}

export async function importCsvAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  if (!(await requireAdmin())) return { error: 'Not allowed.' };
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a CSV file first.' };
  if (file.size > 2_000_000) return { error: 'That file is over 2 MB. Is it the right export?' };

  const { rows, skipped, headers } = parseSelarCsv(await file.text());
  if (!rows.length) return { error: skipped[0]?.reason ?? 'No usable rows found.', skipped, headers };

  const db = pbAdminClient();
  let imported = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map(r => ({ ...r, source: 'selar_csv' }));
    const { error } = await db.from('pb_purchases').upsert(chunk, { onConflict: 'email' });
    if (!error) { imported += chunk.length; continue; }
    // One bad row (e.g. an order id already used by another email) should not sink the batch: retry row by row.
    for (const row of chunk) {
      const { error: e } = await db.from('pb_purchases').upsert(row, { onConflict: 'email' });
      if (e) skipped.push({ line: rows.indexOf(rows.find(r => r.email === row.email)!) + 2, reason: `${row.email}: ${e.message}` });
      else imported++;
    }
  }
  await logSync(pbAdminClient(), 'csv', imported ? 'ok' : 'failed', `CSV import: ${imported} imported, ${skipped.length} skipped`);
  return { imported, skipped, headers };
}

export async function generateCodesAction(_prev: CodesState, form: FormData): Promise<CodesState> {
  if (!(await requireAdmin())) return { error: 'Not allowed.' };
  const count = Math.min(50, Math.max(1, Number(form.get('count')) || 1));
  const db = pbAdminClient();
  const codes: string[] = [];

  for (let i = 0; i < count; i++) {
    const code = generateCode();
    const { data: purchase, error } = await db.from('pb_purchases').insert({ source: 'code', purchased_at: new Date().toISOString() }).select('id').single();
    if (error || !purchase) return { error: 'Could not create a purchase record.', codes };
    const { error: codeErr } = await db.from('pb_activation_codes').insert({ code_hash: hashCode(code), purchase_id: purchase.id });
    if (codeErr) {
      await db.from('pb_purchases').delete().eq('id', purchase.id);
      i--; // astronomically rare hash collision: draw another code
      continue;
    }
    codes.push(code);
  }
  return { codes };
}
