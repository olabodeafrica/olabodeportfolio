/**
 * Stamp personal copies by hand (group sales, VIPs, a buyer who asks, or testing). Same stamp as the dashboard download.
 *
 *   npm run stamp:playbook -- master.pdf "Chidinma Okafor" chidi@gmail.com SEL-48213 [outDir]
 *   npm run stamp:playbook -- master.pdf --csv selar-sales.csv [outDir]
 *
 * Needs PLAYBOOK_STAMP_SECRET (in .env.local) so fingerprints match the ones the website produces.
 * Writes <outDir>/fingerprints.csv: keep it, and match any leaked copy by searching the file's text for "OLB-".
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseSelarCsv } from '../lib/playbook/csv';
import { personalFileName, stampPlaybook, type Buyer } from '../lib/playbook/stamp';

async function main() {
  const [master, a, b, c, d] = process.argv.slice(2);
  const secret = process.env.PLAYBOOK_STAMP_SECRET;
  if (!secret) { console.error('Set PLAYBOOK_STAMP_SECRET (it is in .env.local). Without it the fingerprints would not match the website.'); process.exit(1); }
  if (!master || !a) {
    console.error('Usage: stamp:playbook -- master.pdf "Name" email [orderId] [outDir]   |   master.pdf --csv sales.csv [outDir]');
    process.exit(1);
  }
  const bytes = await readFile(master);
  let buyers: Buyer[];
  if (a === '--csv') {
    const { rows, skipped } = parseSelarCsv(await readFile(b, 'utf8'));
    skipped.forEach(s => console.warn(`skipped line ${s.line}: ${s.reason}`));
    buyers = rows.map(r => ({ name: r.name ?? '', email: r.email, orderId: r.order_id }));
  } else {
    buyers = [{ name: a, email: b, orderId: c }];
  }
  const outDir = (a === '--csv' ? c : d) ?? 'stamped';
  await mkdir(outDir, { recursive: true });

  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const log = ['file,name,email,order_id,fingerprint'];
  for (const buyer of buyers) {
    const t = Date.now();
    const { pdf, fingerprint } = await stampPlaybook(bytes, buyer, { secret });
    const file = path.join(outDir, personalFileName(buyer.name));
    await writeFile(file, pdf);
    log.push([path.basename(file), buyer.name, buyer.email, buyer.orderId ?? '', fingerprint].map(q).join(','));
    console.log(`✓ ${file}  (${(pdf.length / 1e6).toFixed(1)} MB, ${Date.now() - t} ms, ${fingerprint})`);
  }
  await writeFile(path.join(outDir, 'fingerprints.csv'), log.join('\n') + '\n');
}
main();
