#!/usr/bin/env node
// Makes the "box" widgets in the Playbook PDF actually clickable.
//
// Some boxes are only DRAWN (no form field on them), so tapping does nothing: the 50-box debt payoff tracker, the
// "Progress on my Big 3" boxes on each sprint review page, and the 1-5 energy boxes on every weekly page.
// This finds them from the page geometry, puts a real field over each, and writes a fixed copy:
//   - progress boxes: checkboxes that fill the box in green when ticked
//   - a row of circles (the 1-5 energy rating): ONE radio group, so you pick a single level (click again to clear)
// Pages with no fields at all (Olabode's worked examples) are left alone. The original file is never modified.
//
//   node scripts/fix-playbook-checkboxes.mjs [input.pdf] [output.pdf] [--dry]
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, PDFName } from 'pdf-lib';

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const dry = process.argv.includes('--dry');
const input = args[0] || path.join(homedir(), 'Downloads', 'The-2027-Life-Playbook-by-Olabode-Ogunfuye.pdf');
const output = args[1] || input.replace(/\.pdf$/i, '-fixed.pdf');
const bytes = readFileSync(input);

const GREEN = [0.184, 0.478, 0.333];   // #2F7A55, the Playbook's green
const SAFFRON = [0.788, 0.541, 0.071]; // #C98A12

// ---- 1. find drawn boxes that have no field over them -------------------------------------------------------
const pdfjs = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: true }).promise;
const plan = []; // { page (1-based), kind: 'check'|'radio', boxes: [{x,y,w,h}...] , label }
for (let p = 1; p <= pdfjs.numPages; p++) {
  const page = await pdfjs.getPage(p);
  const widgets = (await page.getAnnotations()).filter(a => a.subtype === 'Widget').map(a => a.rect);
  if (!widgets.length) continue; // an example page, not a fillable one
  const ol = await page.getOperatorList();
  const seen = new Map();
  const add = (x, y, w, h, shape = 'box') => {
    if (w < 8 || w > 25 || h < 8 || h > 25 || Math.abs(w - h) > 3) return;
    const cx = x + w / 2, cy = y + h / 2;
    if (widgets.some(([a, b, c, d]) => cx >= a && cx <= c && cy >= b && cy <= d)) return; // already clickable
    seen.set(`${shape}|${x.toFixed(1)},${y.toFixed(1)},${w.toFixed(1)},${h.toFixed(1)}`, { x, y, w, h, shape });
  };
  for (let k = 0; k < ol.fnArray.length; k++) {
    if (ol.fnArray[k] !== OPS.constructPath) continue;
    const [ops, c] = ol.argsArray[k];
    if (ops.length === 1 && ops[0] === OPS.rectangle) { add(c[0], c[1], c[2], c[3]); continue; }
    // a circle: moveTo + four curveTo
    if (ops.length === 5 && ops[0] === OPS.moveTo && ops.slice(1).every(o => o === OPS.curveTo)) {
      const xs = [], ys = []; for (let j = 0; j < c.length; j += 2) { xs.push(c[j]); ys.push(c[j + 1]); }
      const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      if (Math.abs(w - h) < 0.6) add(Math.min(...xs), Math.min(...ys), w, h, 'circle');
      continue;
    }
    // a closed four-sided path: moveTo + 3-4 lineTo (+ close)
    const lines = ops.filter(o => o === OPS.lineTo).length, curves = ops.some(o => o === OPS.curveTo || o === OPS.curveTo2 || o === OPS.curveTo3);
    if (!curves && ops[0] === OPS.moveTo && lines >= 3 && lines <= 4 && ops.length <= 6) {
      const xs = [], ys = []; for (let j = 0; j < c.length; j += 2) { xs.push(c[j]); ys.push(c[j + 1]); }
      add(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    }
  }
  // rows: same y and size, left to right, evenly spaced and close together
  const byRow = new Map();
  for (const b of seen.values()) { const key = `${b.shape}|${b.y.toFixed(1)}|${b.w.toFixed(1)}|${b.h.toFixed(1)}`; byRow.set(key, [...(byRow.get(key) ?? []), b]); }
  const rows = [...byRow.values()].map(r => r.sort((a, b) => a.x - b.x)).filter(r => r.length >= 3 && r.every((b, i) => i === 0 || b.x - r[i - 1].x <= b.w * 2.2));
  if (!rows.length) continue;
  const circleRows = rows.filter(r => r[0].shape === 'circle');
  const progress = rows.filter(r => r[0].shape === 'box');
  for (const r of circleRows) plan.push({ page: p, kind: 'radio', boxes: r, label: 'energy' });
  if (progress.length) plan.push({ page: p, kind: 'check', boxes: progress.flat().sort((a, b) => b.y - a.y || a.x - b.x), label: 'progress' });
}

const tally = {};
for (const pl of plan) { const k = `${pl.kind}:${pl.boxes.length}`; tally[k] = (tally[k] ?? 0) + 1; }
console.log('Boxes with no field, on fillable pages:');
for (const pl of plan.filter(x => x.kind === 'check')) console.log(`  page ${pl.page}: ${pl.boxes.length} progress boxes`);
const energy = plan.filter(x => x.kind === 'radio');
console.log(`  ${energy.length} energy rating rows (${[...new Set(energy.map(e => e.boxes.length))].join('/')} circles each) on pages ${energy.map(e => e.page).join(', ')}`);
if (dry) process.exit(0);

// ---- 2. add real fields ---------------------------------------------------------------------------------------
const doc = await PDFDocument.load(bytes, { updateMetadata: false });
const form = doc.getForm();
const stream = (w, h, body) => doc.context.register(doc.context.stream(body, { Type: 'XObject', Subtype: 'Form', FormType: 1, BBox: [0, 0, w, h], Resources: {} }));
const fillStream = (w, h, [r, g, b], round) => {
  if (!round) return stream(w, h, `q ${r} ${g} ${b} rg 1.6 1.6 ${(w - 3.2).toFixed(2)} ${(h - 3.2).toFixed(2)} re f Q`);
  const cx = w / 2, cy = h / 2, rx = w / 2 - 1.6, ry = h / 2 - 1.6, k = 0.5523, f = n => n.toFixed(3);
  return stream(w, h, `q ${r} ${g} ${b} rg ${f(cx + rx)} ${f(cy)} m ` +
    `${f(cx + rx)} ${f(cy + k * ry)} ${f(cx + k * rx)} ${f(cy + ry)} ${f(cx)} ${f(cy + ry)} c ` +
    `${f(cx - k * rx)} ${f(cy + ry)} ${f(cx - rx)} ${f(cy + k * ry)} ${f(cx - rx)} ${f(cy)} c ` +
    `${f(cx - rx)} ${f(cy - k * ry)} ${f(cx - k * rx)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)} c ` +
    `${f(cx + k * rx)} ${f(cy - ry)} ${f(cx + rx)} ${f(cy - k * ry)} ${f(cx + rx)} ${f(cy)} c f Q`);
};
const emptyStream = (w, h) => stream(w, h, 'q Q');
const setAppearance = (widget, w, h, onName, colour, round = false) => {
  const on = fillStream(w, h, colour, round), off = emptyStream(w, h);
  const ap = doc.context.obj({ N: { [onName]: on, Off: off }, D: { [onName]: on, Off: off } });
  widget.dict.set(PDFName.of('AP'), ap);
  widget.dict.set(PDFName.of('AS'), PDFName.of('Off'));
  widget.dict.set(PDFName.of('MK'), doc.context.obj({ BC: [], BG: [] })); // no viewer-painted border or background: the page already draws the box
};

let added = 0;
for (const pl of plan) {
  const page = doc.getPages()[pl.page - 1];
  if (pl.kind === 'check') {
    pl.boxes.forEach((b, i) => {
      const cb = form.createCheckBox(`box_p${pl.page}_${String(i + 1).padStart(2, '0')}`);
      cb.addToPage(page, { x: b.x, y: b.y, width: b.w, height: b.h, borderWidth: 0 });
      setAppearance(cb.acroField.getWidgets()[0], b.w, b.h, 'Yes', GREEN);
      added++;
    });
  } else {
    const rg = form.createRadioGroup(`energy_p${pl.page}`);
    pl.boxes.forEach((b, i) => {
      rg.addOptionToPage(String(i + 1), page, { x: b.x, y: b.y, width: b.w, height: b.h, borderWidth: 0 });
      const widgets = rg.acroField.getWidgets();
      setAppearance(widgets[widgets.length - 1], b.w, b.h, String(i + 1), SAFFRON, true);
      added++;
    });
  }
}
const out = await doc.save({ updateFieldAppearances: false }); // don't regenerate the 7,669 existing fields
writeFileSync(output, out);
console.log(`Added ${added} clickable boxes (${Object.entries(tally).map(([k, n]) => `${n}x ${k}`).join(', ')}).\nWrote ${output} (${(out.length / 1e6).toFixed(1)} MB). The original is untouched.`);
