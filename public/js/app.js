// Page logic. Everything stays in this tab's memory: no network, no storage.
import { createEngine, CATEGORY_INFO } from './engine.js?v=20261221f';
import { readFile, preloadPdf } from './formats.js?v=20261221f';
import { writeZip } from './zip.js?v=20261221f';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const tick = () => new Promise((r) => setTimeout(r, 30));
const fmtSize = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`;

const engine = createEngine({ nlp: window.nlp });
const state = { files: [], docs: [], ents: [], overrides: new Map(), plan: null, outputs: [], issues: [], pv: 0, pvAfter: true, filter: '' };
const NAME_TYPES = ['person', 'org', 'location', 'other'];
const TYPE_LABEL = { person: 'Person', org: 'Organisation', location: 'Place', other: 'Other' };

preloadPdf()?.catch(() => {});

/* ---------------- step 1: files ---------------- */

const drop = $('#drop'), fileInput = $('#file');
drop.addEventListener('click', () => fileInput.click());
drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
fileInput.addEventListener('change', () => { const list = [...fileInput.files]; fileInput.value = ''; addFiles(list); });
['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => addFiles([...e.dataTransfer.files]));
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());
$('#paste').addEventListener('input', updateFindButton);

async function addFiles(list) {
  drop.classList.add('busy');
  for (const f of list) {
    const item = { name: f.name, size: f.size, doc: null, error: null };
    state.files.push(item);
    renderFiles();
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      item.doc = await readFile(f.name, bytes);
    } catch (err) {
      item.error = err.message || 'Could not read this file.';
    }
    renderFiles();
  }
  drop.classList.remove('busy');
}

function renderFiles() {
  const ul = $('#files');
  ul.replaceChildren();
  state.files.forEach((f, i) => {
    const li = el('li', f.error ? 'err' : '');
    li.append(el('span', 'fname', f.name), el('span', 'fsize', f.doc || f.error ? fmtSize(f.size) : 'reading…'));
    if (f.error) li.append(el('span', 'ferr', f.error));
    const x = el('button', 'x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', `Remove ${f.name}`);
    x.addEventListener('click', () => { state.files.splice(i, 1); renderFiles(); });
    li.append(x);
    ul.append(li);
  });
  updateFindButton();
}
function updateFindButton() {
  $('#find').disabled = !(state.files.some((f) => f.doc) || $('#paste').value.trim());
}

const mode = () => document.querySelector('input[name=mode]:checked').value;
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => { if (state.ents.length) { replan(); renderList(); renderPreview(); } }));

function parseLines(text) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean);
}
function customTerms() {
  return parseLines($('#always').value).map((l) => {
    const [a, b] = l.split(/\s+=\s+|=/).map((x) => x && x.trim());
    let type = 'other';
    if (/\b(ltd|limited|plc|llp|llc|inc|corp|gmbh|group|holdings|partners|solutions|systems|services|technologies|consulting)\.?$/i.test(a)) type = 'org';
    if (addedTypes.has(a)) type = addedTypes.get(a);
    return { text: a, replacement: b || null, type };
  }).filter((c) => c.text);
}
// Items added in step 2 keep the type chosen in the "Add" box
const addedTypes = new Map();

/* ---------------- detection ---------------- */

$('#find').addEventListener('click', () => runDetect(true));

async function runDetect(scroll) {
  const st = $('#status1');
  st.className = 'status busy';
  st.textContent = 'Looking for personal data…';
  $('#find').disabled = true;
  await tick();
  try {
    const docs = state.files.filter((f) => f.doc).map((f) => f.doc);
    const pasted = $('#paste').value;
    if (pasted.trim()) docs.push(await readFile('Pasted text.txt', new TextEncoder().encode(pasted)));
    state.docs = docs;
    const t0 = performance.now();
    const ents = engine.detect(docs, { custom: customTerms(), keep: parseLines($('#never').value), hints: docs.flatMap((d) => d.hints || []) });
    for (const e of ents) {
      const o = state.overrides.get(e.key);
      if (!o) continue;
      if (o.type && o.type !== e.type && NAME_TYPES.includes(o.type)) engine.retype(e, o.type);
      if (o.on !== undefined) e.on = o.on;
      if (o.rep) e.customReplacement = o.rep;
    }
    state.ents = ents;
    state.corpus = engine.corpusWords(docs);
    replan();
    state.pv = 0;
    renderCats();
    renderList();
    renderPvFiles();
    renderPreview();
    $('#step2').hidden = false;
    $('#step3').hidden = true;
    st.className = 'status';
    const onCount = ents.filter((e) => e.on).length;
    st.textContent = `Found ${ents.length} item${ents.length === 1 ? '' : 's'} in ${Math.max(1, Math.round(performance.now() - t0))} ms. ${onCount} will be replaced.`;
    if (scroll) $('#step2').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error(err);
    st.className = 'status';
    st.textContent = 'Something went wrong: ' + err.message;
  } finally {
    updateFindButton();
  }
}

function replan() {
  state.plan = engine.makePlan(state.ents, { mode: mode(), corpusWords: state.corpus || new Set() });
}
function setOverride(e, patch) {
  state.overrides.set(e.key, { ...(state.overrides.get(e.key) || {}), ...patch });
}

/* ---------------- review list ---------------- */

const catOrder = Object.keys(CATEGORY_INFO);
function catsPresent() {
  const m = new Map();
  for (const e of state.ents) m.set(e.category, (m.get(e.category) || []).concat(e));
  return catOrder.filter((c) => m.has(c)).map((c) => [c, m.get(c)]);
}
function renderCats() {
  const box = $('#cats');
  box.replaceChildren();
  for (const [c, list] of catsPresent()) {
    const on = list.filter((e) => e.on).length;
    const b = el('button', 'cat' + (on === 0 ? ' off' : ''));
    b.type = 'button';
    b.append(el('span', null, CATEGORY_INFO[c].label), el('b', null, on === list.length ? String(list.length) : `${on}/${list.length}`));
    b.title = on ? 'Click to keep all of these' : 'Click to replace all of these';
    b.addEventListener('click', () => {
      const turnOn = on === 0;
      for (const e of list) { e.on = turnOn; setOverride(e, { on: turnOn }); }
      replan(); renderCats(); renderList(); renderPreview();
    });
    box.append(b);
  }
}

function renderList() {
  const list = $('#list');
  list.replaceChildren();
  const q = state.filter.toLowerCase();
  let shown = 0;
  for (const [c, ents] of catsPresent()) {
    const items = ents.filter((e) => !q || e.value.toLowerCase().includes(q));
    if (!items.length) continue;
    const h = el('div', 'group-h');
    // One box per section: tick or untick everything in it (respects the search filter).
    const all = el('input');
    all.type = 'checkbox';
    const onCount = items.filter((e) => e.on).length;
    all.checked = onCount === items.length;
    all.indeterminate = onCount > 0 && onCount < items.length;
    all.setAttribute('aria-label', `Replace all ${CATEGORY_INFO[c].label}`);
    all.title = all.checked ? 'Untick everything in this section' : 'Tick everything in this section';
    all.addEventListener('change', () => {
      for (const e of items) { e.on = all.checked; setOverride(e, { on: all.checked }); }
      replan(); renderCats(); renderList(); renderPreview();
    });
    const lab = el('label', 'group-all');
    lab.append(all, el('span', null, CATEGORY_INFO[c].label));
    h.append(lab, el('span', null, `${onCount}/${items.length}`));
    list.append(h);
    for (const e of items) { list.append(rowFor(e)); shown++; }
  }
  if (!shown) list.append(el('div', 'empty', state.ents.length ? 'Nothing matches that search.' : 'Nothing personal was found. Add anything that was missed below.'));
  const on = state.ents.filter((e) => e.on).length;
  $('#count').textContent = `${on} of ${state.ents.length} on`;
}

function syncGroupBoxes() {
  for (const h of document.querySelectorAll('#list .group-h')) {
    const rows = [];
    for (let n = h.nextElementSibling; n && !n.classList.contains('group-h'); n = n.nextElementSibling) {
      const cb = n.querySelector('input[type=checkbox]');
      if (cb) rows.push(cb.checked);
    }
    const on = rows.filter(Boolean).length;
    const all = h.querySelector('input[type=checkbox]');
    all.checked = on === rows.length;
    all.indeterminate = on > 0 && on < rows.length;
    h.lastElementChild.textContent = `${on}/${rows.length}`;
  }
}

function rowFor(e) {
  const row = el('div', 'row' + (e.on ? '' : ' off'));
  row.setAttribute('role', 'listitem');
  const cb = el('input');
  cb.type = 'checkbox';
  cb.checked = e.on;
  cb.setAttribute('aria-label', `Replace ${e.value}`);
  cb.addEventListener('change', () => {
    e.on = cb.checked;
    setOverride(e, { on: e.on });
    row.classList.toggle('off', !e.on);
    replan(); refreshPlaceholders(); renderCats(); renderPreview(); syncGroupBoxes();
    $('#count').textContent = `${state.ents.filter((x) => x.on).length} of ${state.ents.length} on`;
  });
  const orig = el('div', 'orig');
  const v = el('span', 'v', e.value);
  v.title = e.value;
  const meta = el('div', 'meta');
  meta.append(el('small', null, `×${e.count}`));
  if (e.sub && !NAME_TYPES.includes(e.type)) meta.append(el('small', null, e.sub));
  if (e.category === 'other' || e.category === 'acronym' || (e.conf <= 1 && e.type !== 'other')) meta.append(el('span', 'tag low', 'check'));
  if (e.custom) meta.append(el('span', 'tag', 'added'));
  if (NAME_TYPES.includes(e.type)) {
    const sel = el('select', 'type');
    sel.setAttribute('aria-label', `Type of ${e.value}`);
    for (const t of NAME_TYPES) { const o = el('option', null, TYPE_LABEL[t]); o.value = t; if (t === e.type) o.selected = true; sel.append(o); }
    sel.addEventListener('change', () => {
      engine.retype(e, sel.value);
      setOverride(e, { type: sel.value });
      replan(); renderCats(); renderList(); renderPreview();
    });
    meta.append(sel);
  }
  orig.append(v, meta);
  const rep = el('input', 'rep');
  rep.type = 'text';
  rep.dataset.key = e.key;
  rep.value = e.customReplacement || '';
  rep.placeholder = e.on ? state.plan.replacementFor(e) : 'kept as is';
  rep.setAttribute('aria-label', `Replacement for ${e.value}`);
  let t;
  rep.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      e.customReplacement = rep.value.trim() || undefined;
      setOverride(e, { rep: e.customReplacement });
      replan(); renderPreview();
    }, 250);
  });
  row.append(cb, orig, rep);
  return row;
}
function refreshPlaceholders() {
  const byKey = new Map(state.ents.map((e) => [e.key, e]));
  document.querySelectorAll('#list input.rep').forEach((inp) => {
    const e = byKey.get(inp.dataset.key);
    if (e) inp.placeholder = e.on ? state.plan.replacementFor(e) : 'kept as is';
  });
}
$('#filter').addEventListener('input', (ev) => { state.filter = ev.target.value; renderList(); });

$('#add-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const text = $('#add-text').value.trim();
  if (!text) return;
  const type = $('#add-type').value;
  const line = text;
  const ta = $('#always');
  ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + line;
  $('#add-text').value = '';
  addedTypes.set(text, type);
  runDetect(false);
});

/* ---------------- preview ---------------- */

function renderPvFiles() {
  const sel = $('#pv-file');
  sel.replaceChildren();
  state.docs.forEach((d, i) => { const o = el('option', null, d.name); o.value = String(i); sel.append(o); });
}
$('#pv-file').addEventListener('change', (e) => { state.pv = +e.target.value; renderPreview(); });
$('#pv-after').addEventListener('click', () => { state.pvAfter = true; $('#pv-after').classList.add('on'); $('#pv-before').classList.remove('on'); renderPreview(); });
$('#pv-before').addEventListener('click', () => { state.pvAfter = false; $('#pv-before').classList.add('on'); $('#pv-after').classList.remove('on'); renderPreview(); });

function segMode(m) { return m === 'formula' ? 'terms' : m === 'sheetname' ? 'full' : m; }
function renderPreview() {
  const box = $('#preview');
  box.replaceChildren();
  const doc = state.docs[state.pv];
  if (!doc || !state.plan) return;
  const frag = document.createDocumentFragment();
  let total = 0, lastWhere = null;
  const LIMIT = 60000;
  const groups = new Map();
  for (const seg of doc.segments) {
    if (seg.mode === 'context' || seg.mode === 'skip' || !seg.text.trim()) continue;
    if (!groups.has(seg.where)) groups.set(seg.where, []);
    groups.get(seg.where).push(seg);
  }
  for (const seg of [...groups.values()].flat()) {
    if (seg.where !== lastWhere) { frag.append(el('span', 'where', seg.where)); lastWhere = seg.where; }
    const r = state.plan.apply(seg.text, segMode(seg.mode));
    let pos = 0;
    for (const sp of r.spans) {
      frag.append(seg.text.slice(pos, sp.start));
      const m = el('mark', state.pvAfter ? '' : 'was', state.pvAfter ? sp.rep : sp.orig);
      m.title = state.pvAfter ? `Was: ${sp.orig}` : `Becomes: ${sp.rep}`;
      frag.append(m);
      pos = sp.end;
    }
    frag.append(seg.text.slice(pos).replace(/\n{3,}/g, '\n\n') + '\n');
    total += seg.text.length;
    if (total > LIMIT) { frag.append(el('span', 'more', 'Preview shortened. The whole file is still processed.')); break; }
  }
  box.append(frag);
}

/* ---------------- step 3: anonymise ---------------- */

$('#back1').addEventListener('click', () => $('#step1').scrollIntoView({ behavior: 'smooth' }));
$('#back2').addEventListener('click', () => $('#step2').scrollIntoView({ behavior: 'smooth' }));
$('#run').addEventListener('click', () => runAnonymise(true));

async function runAnonymise(scroll) {
  const st = $('#status2');
  st.className = 'status busy';
  st.textContent = 'Anonymising and re-scanning…';
  $('#run').disabled = true;
  await tick();
  try {
    replan();
    const plan = state.plan;
    const apply = (t, m) => plan.apply(t, segMode(m));
    const outputs = [];
    for (const d of state.docs) {
      const r = await d.build(apply, { blankImages: $('#blank-images').checked });
      outputs.push({ ...r, src: d });
    }
    state.outputs = outputs;
    state.issues = engine.leakCheck(outputs.map((o) => ({ name: o.name, segments: o.outSegs })), state.ents, plan, { keep: parseLines($('#never').value) });
    renderResults();
    $('#step3').hidden = false;
    st.className = 'status';
    st.textContent = '';
    if (scroll) $('#step3').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error(err);
    st.className = 'status';
    st.textContent = 'Something went wrong: ' + err.message;
  } finally {
    $('#run').disabled = false;
  }
}

function renderResults() {
  const leak = $('#leak');
  leak.replaceChildren();
  const issues = state.issues;
  if (!issues.length) {
    leak.className = 'leak ok';
    leak.append(el('strong', null, 'Second scan: nothing else found.'));
    leak.append(el('p', null, 'The result was scanned again from scratch for names, emails, numbers and anything name-like. Nothing new turned up. Still give it a read before you share it.'));
  } else {
    leak.className = 'leak bad';
    leak.append(el('strong', null, `Second scan: ${issues.length} thing${issues.length > 1 ? 's' : ''} to check.`));
    leak.append(el('p', null, 'These still look personal. Tick the ones to remove and run again, or leave them if they are fine.'));
    const ul = el('ul');
    const KIND = { residual: 'Still present', new: 'Looks like a name', hidden: 'Hidden spelling', initials: 'Possible initials' };
    issues.forEach((i, k) => {
      const li = el('li');
      const lab = el('label');
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = i.kind !== 'initials' && i.kind !== 'hidden';
      cb.dataset.k = String(k);
      if (i.kind === 'hidden') cb.disabled = true;
      lab.append(cb, document.createTextNode(i.value));
      const ctx = el('span', 'ctx');
      ctx.append(document.createTextNode(`${KIND[i.kind] || ''}${i.file ? ' · ' + i.file : ''}${i.where ? ' · ' + i.where : ''} — `));
      const parts = String(i.context || '').split(/⟦|⟧/);
      parts.forEach((p, n) => ctx.append(n === 1 ? el('em', null, p) : document.createTextNode(p.replace(/\s+/g, ' '))));
      li.append(lab, ctx);
      ul.append(li);
    });
    leak.append(ul);
    const again = el('button', 'btn', 'Add ticked items and run again');
    again.type = 'button';
    again.addEventListener('click', async () => {
      const picked = [...ul.querySelectorAll('input:checked')].map((cb) => issues[+cb.dataset.k]);
      if (!picked.length) return;
      const ta = $('#always');
      const lines = picked.map((i) => i.value).filter((v, n, a) => a.indexOf(v) === n);
      ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + lines.join('\n');
      for (const i of picked) if (i.type === 'person' || i.type === 'org') addedTypes.set(i.value, i.type);
      await runDetect(false);
      await runAnonymise(false);
    });
    leak.append(again);
  }

  const outs = $('#outs');
  outs.replaceChildren();
  for (const o of state.outputs) {
    let ta = null;
    const li = el('li', o.textOut != null && o.src.name === 'Pasted text.txt' ? 'textout' : '');
    const top = li.classList.contains('textout') ? el('div', 'row-top') : li;
    const nm = el('div', 'on', o.name);
    nm.append(el('small', null, `from ${o.src.name} · ${fmtSize(o.bytes.length)}`));
    const b = el('button', 'btn', 'Download');
    b.type = 'button';
    b.addEventListener('click', () => download(o.bytes, o.name));
    top.append(nm);
    if (li.classList.contains('textout')) {
      const copy = el('button', 'btn', 'Copy text');
      copy.type = 'button';
      copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(o.textOut); copy.textContent = 'Copied'; } catch { if (ta) ta.select(); } });
      const btns = el('div');
      btns.append(copy, document.createTextNode(' '), b);
      top.append(btns);
      li.append(top);
      ta = el('textarea');
      ta.rows = 8;
      ta.readOnly = true;
      ta.value = o.textOut;
      li.append(ta);
    } else top.append(b);
    outs.append(li);
  }

  const w = $('#warnings');
  w.replaceChildren();
  for (const o of state.outputs) {
    for (const x of o.src.warnings || []) {
      const p = el('p', x.level === 'info' ? 'info' : '');
      p.append(el('b', null, o.src.name + ': '), document.createTextNode(x.text));
      w.append(p);
    }
  }
  $('#dl-all').hidden = state.outputs.length < 2;
}

function download(bytes, name, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = el('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
$('#dl-all').addEventListener('click', async () => {
  const seen = new Set();
  const entries = state.outputs.map((o) => {
    let n = o.name, k = 2;
    while (seen.has(n)) n = o.name.replace(/(\.[^.]+)?$/, ` ${k++}$1`);
    seen.add(n);
    return { name: n, data: o.bytes };
  });
  download(await writeZip(entries, { store: true }), 'anonymised files.zip', 'application/zip');
});
$('#dl-key').addEventListener('click', () => {
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const rows = [['Type', 'Original', 'Replaced with', 'Times found'].map(q).join(',')];
  for (const e of state.ents.filter((x) => x.on)) rows.push([CATEGORY_INFO[e.category]?.label || e.type, e.value, state.plan.replacementFor(e), e.count].map(q).join(','));
  download(new TextEncoder().encode('\ufeff' + rows.join('\r\n')), 'anonymisation key.csv', 'text/csv');
});
$('#clear').addEventListener('click', () => {
  state.files = []; state.docs = []; state.ents = []; state.outputs = []; state.overrides.clear(); state.plan = null;
  document.querySelectorAll('textarea').forEach((t) => (t.value = ''));
  location.reload();
});
