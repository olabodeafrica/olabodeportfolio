#!/usr/bin/env node
// Uploads the clean master PDF to the PRIVATE Supabase bucket "playbook". Never make that bucket public.
//   npm run upload:playbook                       # ~/Downloads/The-2027-Life-Playbook-by-Olabode-Ogunfuye.pdf
//   npm run upload:playbook -- path/to/new.pdf    # a new edition; also bump PLAYBOOK_MASTER_VERSION
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.'); process.exit(1); }

const file = process.argv[2] || path.join(homedir(), 'Downloads', 'The-2027-Life-Playbook-by-Olabode-Ogunfuye.pdf');
const dest = 'master/The-2027-Life-Playbook-by-Olabode-Ogunfuye.pdf';
const bytes = readFileSync(file);
if (bytes.subarray(0, 5).toString() !== '%PDF-') { console.error('That file is not a PDF.'); process.exit(1); }

const db = createClient(url, key, { auth: { persistSession: false } });
const { data: buckets, error: lerr } = await db.storage.listBuckets();
if (lerr) { console.error(lerr.message); process.exit(1); }
const existing = buckets.find(b => b.name === 'playbook');
if (!existing) {
  const { error } = await db.storage.createBucket('playbook', { public: false });
  if (error) { console.error('Could not create bucket:', error.message); process.exit(1); }
  console.log('Created private bucket "playbook".');
} else if (existing.public) {
  console.error('Bucket "playbook" is PUBLIC. Make it private in Supabase (Storage > playbook > Edit bucket) and run this again.');
  process.exit(1);
}
const { error } = await db.storage.from('playbook').upload(dest, bytes, { contentType: 'application/pdf', upsert: true });
if (error) { console.error('Upload failed:', error.message); process.exit(1); }
console.log(`Uploaded ${(bytes.length / 1e6).toFixed(1)} MB to playbook/${dest} (private).`);
