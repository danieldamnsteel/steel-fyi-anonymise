// End-to-end test: read fixtures, detect, anonymise, then grep every byte of the output.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const nlp = require('./compromise.cjs');
const { createEngine, fold } = await import('../public/js/engine.js');
const { readFile } = await import('../public/js/formats.js');
const { readZip, isZip } = await import('../public/js/zip.js');

const dir = process.argv[2] || 'tests/fixtures';
const outDir = process.argv[3] || process.env.TMPDIR + '/anon-out';
const mode = process.argv[4] || 'pseudonym';
fs.mkdirSync(outDir, { recursive: true });
const PLANTED = `Benedikt Zawadzki|Zawadzki|bzawadzki|Ngozi|Okonkwo-Barnes|Okonkwo|Thaddeus|Vowles|Quillfeather|Ermintrude|Pellucid|07700 900456|161 496 0123|Larkspur|WA14 2QX|Altrincham|09876543|vowles-family|Wilhelmina|Strathearn|Ostrava|Cosimo|Dellacroce|Brindlecombe|07700 900321|Marchetti|Leocadia|Fenwright|Oyelaran|Pemberton-Haigh|Haverstock|Renée|Ignatius|Bellweather|14/02/1981|AB 12 34 56 C|Corriston|BL1 4QR|203.0.113.45|Osvaldo|Krzeminski|Philippa|Tremlow|Aoife|Bhriain|Hallsworth|ehallsworth|7700900789`.split('|');

const eng = createEngine({ nlp });
const docs = [];
for (const f of fs.readdirSync(dir).filter((f) => !f.startsWith('.'))) {
  try { docs.push(await readFile(f, new Uint8Array(fs.readFileSync(path.join(dir, f))))); }
  catch (e) { console.log('READ FAIL', f, e.message); }
}
const t0 = Date.now();
const ents = eng.detect(docs, { hints: docs.flatMap((d) => d.hints || []) });
console.log(`Detected ${ents.length} items in ${Date.now() - t0} ms`);
const byCat = {};
for (const e of ents) (byCat[e.category] = byCat[e.category] || []).push(`${e.on ? '' : '(off)'}${e.value}×${e.count}`);
for (const [c, l] of Object.entries(byCat)) console.log(' ', c.padEnd(8), l.join(' | '));
const plan = eng.makePlan(ents, { mode, corpusWords: eng.corpusWords(docs) });
const outDocs = [];
for (const d of docs) {
  const r = await d.build((t, m) => plan.apply(t, m), { blankImages: false });
  fs.writeFileSync(path.join(outDir, r.name), r.bytes);
  outDocs.push({ name: r.name, segments: r.outSegs, bytes: r.bytes, warnings: d.warnings });
}
const issues = eng.leakCheck(outDocs, ents, plan);
console.log('\nLEAK CHECK issues:', issues.length);
for (const i of issues) console.log(' ', i.kind, JSON.stringify(i.value), i.file, i.where || '', '|', (i.context || '').replace(/\s+/g, ' ').slice(0, 100));

// Raw byte scan of outputs
const norm = (s) => fold(s).toLowerCase();
let leaks = 0;
for (const o of outDocs) {
  let raw = '';
  if (isZip(o.bytes)) { for (const e of await readZip(o.bytes)) raw += '\n' + new TextDecoder().decode(e.data); }
  else raw = new TextDecoder().decode(o.bytes);
  if (o.name.endsWith('.eml')) {
    // decode base64 bodies
    raw += raw.split(/\r?\n\r?\n/).map((b) => { try { return Buffer.from(b.replace(/\s/g, ''), 'base64').toString('utf8'); } catch { return ''; } }).join('\n');
    raw = raw.replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (m, b) => Buffer.from(b, 'base64').toString('utf8'));
  }
  raw = raw.replace(/&amp;/g, '&');
  const n = norm(raw);
  const found = PLANTED.filter((p) => n.includes(norm(p)));
  console.log(`\n${o.name}: ${found.length ? 'LEAKED ' + found.join(', ') : 'no planted values left'}`);
  leaks += found.length;
  for (const w of o.warnings) console.log('   warning:', w.text.slice(0, 110));
}
console.log(`\nTOTAL planted values left: ${leaks}`);
