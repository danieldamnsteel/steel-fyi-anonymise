// File readers and writers. Each reader turns a file into text "segments"
// (including hidden places: headers, footers, comments, tracked changes,
// document properties, sheet names, link targets) and can rebuild the file
// with new text. Everything happens in memory in the browser.
import { readZip, writeZip, isZip } from './zip.js?v=20261221e';

const dec = new TextDecoder('utf-8');
const enc = new TextEncoder();

/* ------------------------------------------------------------------ */
/* XML / HTML tokenising                                               */
/* ------------------------------------------------------------------ */

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', aacute: 'á', agrave: 'à', acirc: 'â', auml: 'ä', aring: 'å', atilde: 'ã', iacute: 'í', igrave: 'ì', iuml: 'ï', oacute: 'ó', ograve: 'ò', ocirc: 'ô', ouml: 'ö', oslash: 'ø', otilde: 'õ', uacute: 'ú', ugrave: 'ù', uuml: 'ü', ccedil: 'ç', ntilde: 'ñ', szlig: 'ß', Eacute: 'É', Ouml: 'Ö', Uuml: 'Ü', Auml: 'Ä', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', trade: '™', pound: '£', euro: '€', middot: '·', bull: '•' };
export function unescapeXml(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(cp); } catch { return m; }
    }
    return NAMED[e] !== undefined ? NAMED[e] : m;
  });
}
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;');

function tokenize(xml) {
  const re = /<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![^>]*>|<[^>]+>|[^<]+/g;
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[0]);
  return out;
}
function tagInfo(tok) {
  if (tok[0] !== '<' || tok.startsWith('<!') || tok.startsWith('<?')) return null;
  const close = tok[1] === '/';
  const self = /\/>$/.test(tok);
  const nm = tok.match(/^<\/?\s*([^\s/>]+)/);
  return { name: nm ? nm[1] : '', close, self };
}
const ATTR_RE = /([^\s=\/<>"']+)\s*=\s*("([^"]*)"|'([^']*)')/g;
function attrsOf(tok) {
  const out = {};
  let m;
  ATTR_RE.lastIndex = 0;
  while ((m = ATTR_RE.exec(tok))) out[m[1]] = m[3] !== undefined ? m[3] : m[4];
  return out;
}
function setAttr(tok, name, value) {
  const re = new RegExp(`(\\s${name.replace(/[.*+?^${}()|[\]\\:]/g, '\\$&')}\\s*=\\s*)("[^"]*"|'[^']*')`);
  return tok.replace(re, (m, a) => `${a}"${escAttr(value)}"`);
}
const local = (n) => n.includes(':') ? n.split(':')[1] : n;

/* ------------------------------------------------------------------ */
/* Generic XML part processor                                          */
/* ------------------------------------------------------------------ */

// cfg: { groups:Set, textTags:Set|'*', standaloneTags:Set, text(stack)->mode|null, attrs(tag, attrName, attrs, stack)->mode|null, where }
function processXmlPart(xml, cfg, segIdPrefix) {
  const toks = tokenize(xml);
  const segs = [];
  const stack = [];
  const groups = [];
  let segN = 0;
  const newSeg = (mode, where) => ({ id: `${segIdPrefix}#${segN++}`, mode, where, pieces: [], text: '' });
  for (let i = 0; i < toks.length; i++) {
    const tok = toks[i];
    if (tok[0] === '<') {
      if (tok.startsWith('<![CDATA[')) {
        const inner = tok.slice(9, -3);
        if (inner.trim()) {
          const s = newSeg('full', cfg.where);
          s.pieces.push({ tok: i, cdata: true, text: inner });
          segs.push(s);
        }
        continue;
      }
      const ti = tagInfo(tok);
      if (!ti) continue;
      if (ti.close) {
        // pop to matching
        for (let j = stack.length - 1; j >= 0; j--) {
          if (stack[j].name === ti.name) {
            const popped = stack.splice(j);
            for (const p of popped.reverse()) {
              if (p.group) {
                const g = groups.pop();
                if (g && g.pieces.length) segs.push(g);
              }
            }
            break;
          }
        }
        continue;
      }
      const attrs = attrsOf(tok);
      // attribute segments
      if (cfg.attrs) {
        for (const [an, av] of Object.entries(attrs)) {
          if (!av || !av.trim()) continue;
          const mode = cfg.attrs(ti.name, an, attrs, stack);
          if (!mode) continue;
          const s = newSeg(mode, cfg.attrWhere ? cfg.attrWhere(ti.name, an) : cfg.where);
          s.pieces.push({ tok: i, attr: an, text: unescapeXml(av) });
          s.tagName = ti.name;
          segs.push(s);
        }
      }
      if (ti.self) continue;
      const isGroup = cfg.groups.has(ti.name);
      stack.push({ name: ti.name, attrs, group: isGroup });
      if (isGroup) groups.push(newSeg('full', cfg.where));
      continue;
    }
    // text token
    if (!tok.length) continue;
    const parent = stack[stack.length - 1];
    if (!parent) continue;
    const text = unescapeXml(tok);
    const g = groups[groups.length - 1];
    const inStandaloneTag = cfg.standaloneTags && stack.some((s) => cfg.standaloneTags.has(s.name));
    if (g && !inStandaloneTag && (cfg.textTags === '*' || cfg.textTags.has(parent.name) || parent.group)) {
      g.pieces.push({ tok: i, text });
      continue;
    }
    if (!text.trim()) continue;
    const mode = cfg.text ? cfg.text(stack, text) : 'full';
    if (!mode) continue;
    const s = newSeg(mode, cfg.where);
    s.pieces.push({ tok: i, text });
    segs.push(s);
  }
  for (const s of segs) s.text = s.pieces.map((p) => p.text).join('');
  return { toks, segs };
}

// Spread replacement spans back over the original pieces (keeps formatting runs).
function distribute(pieceTexts, spans) {
  const bounds = [];
  let o = 0;
  for (const t of pieceTexts) { bounds.push(o); o += t.length; }
  const joined = pieceTexts.join('');
  const out = pieceTexts.map(() => '');
  const pieceAt = (idx) => {
    let k = 0;
    for (let i = 0; i < bounds.length; i++) if (bounds[i] <= idx && pieceTexts[i].length > 0) k = i;
    return k;
  };
  let si = 0;
  for (let i = 0; i < joined.length;) {
    if (si < spans.length && spans[si].start === i) {
      out[pieceAt(i)] += spans[si].rep;
      i = spans[si].end;
      si++;
      continue;
    }
    out[pieceAt(i)] += joined[i];
    i++;
  }
  return out;
}

const sanitizeSheet = (s) => s.replace(/[\[\]:*?\/\\]/g, '').replace(/\s+/g, ' ').trim();

function rebuildXmlPart(part, apply, ctx) {
  const toks = part.toks.slice();
  const outSegs = [];
  for (const seg of part.segs) {
    const res = apply(seg.text, seg.mode === 'sheetname' || seg.mode === 'formula' ? (seg.mode === 'formula' ? 'terms' : 'full') : seg.mode);
    let spans = res.spans;
    if (seg.mode === 'sheetname' || seg.mode === 'formula') {
      spans = spans.map((s) => {
        let rep = sanitizeSheet(s.rep);
        if (seg.mode === 'formula') {
          const after = seg.text.slice(s.end, s.end + 1);
          const before = seg.text.slice(s.start - 1, s.start);
          if (after === '!' && before !== "'" && /\s/.test(rep)) rep = `'${rep}'`;
        }
        return { ...s, rep };
      });
    }
    let newTexts = distribute(seg.pieces.map((p) => p.text), spans);
    if (seg.mode === 'sheetname') newTexts = newTexts.map((t) => t.slice(0, 31));
    // initials follow the author/name in the same tag
    seg.pieces.forEach((p, k) => {
      const nt = newTexts[k];
      if (nt === p.text) return;
      if (p.attr) {
        toks[p.tok] = setAttr(toks[p.tok], p.attr, nt);
        ctx.changedAttr.set(p.tok + '|' + local(p.attr), nt);
      } else if (p.cdata) {
        toks[p.tok] = `<![CDATA[${nt.replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
      } else {
        toks[p.tok] = escText(nt);
        // make sure Word keeps leading/trailing spaces
        for (let j = p.tok - 1; j >= 0 && j >= p.tok - 3; j--) {
          if (/^<w:t(\s|>)/.test(toks[j]) && !/xml:space=/.test(toks[j])) { toks[j] = toks[j].replace(/^<w:t/, '<w:t xml:space="preserve"'); break; }
          if (toks[j][0] === '<') break;
        }
      }
    });
    outSegs.push({ text: res.text, where: seg.where, mode: seg.mode === 'formula' ? 'terms' : seg.mode === 'sheetname' ? 'full' : seg.mode });
  }
  // initials attributes: derive from the new author/name on the same tag
  for (const [key, val] of ctx.changedAttr) {
    const [tokIdx, an] = key.split('|');
    if (an !== 'author' && an !== 'name') continue;
    const t = toks[+tokIdx];
    if (/\sw:initials=|\sinitials=/.test(t)) {
      const ini = val.split(/\s+/).filter(Boolean).map((w) => w.replace(/[^\p{L}]/gu, '')[0] || '').join('').slice(0, 3).toUpperCase() || 'X';
      toks[+tokIdx] = t.replace(/(\s(?:w:)?initials\s*=\s*)("[^"]*"|'[^']*')/, `$1"${ini}"`);
    }
  }
  ctx.changedAttr.clear();
  return { xml: toks.join(''), outSegs };
}

/* ------------------------------------------------------------------ */
/* Office Open XML + OpenDocument                                       */
/* ------------------------------------------------------------------ */

const IMG_BLANK = {
  png: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  gif: 'R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==',
  jpg: '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
};
const b64bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
function blankFor(name) {
  const ext = name.split('.').pop().toLowerCase();
  if (ext === 'png') return b64bytes(IMG_BLANK.png);
  if (ext === 'gif') return b64bytes(IMG_BLANK.gif);
  if (ext === 'jpg' || ext === 'jpeg') return b64bytes(IMG_BLANK.jpg);
  return null;
}

function whereFor(name) {
  const n = name.toLowerCase();
  if (/header\d*\.xml$/.test(n) || n.includes('slidemaster') || n.includes('slidelayout')) return 'Headers and masters';
  if (/footer\d*\.xml$/.test(n)) return 'Footers';
  if (/comment|people\.xml|persons\/|authors\.xml|threadedcomment/.test(n)) return 'Comments and authors';
  if (/footnotes|endnotes/.test(n)) return 'Footnotes';
  if (/docprops\/|meta\.xml/.test(n)) return 'Document properties';
  if (/\.rels$/.test(n)) return 'Link targets';
  if (/notesslide/.test(n)) return 'Speaker notes';
  if (/sharedstrings|worksheets\//.test(n)) return 'Cells';
  if (/workbook\.xml/.test(n)) return 'Sheet names';
  if (/pivotcache/.test(n)) return 'Pivot table cache';
  if (/charts?\//.test(n)) return 'Charts';
  if (/customxml\//.test(n)) return 'Custom XML data';
  if (/slides\/slide/.test(n)) return 'Slides';
  if (/word\/document\.xml|content\.xml/.test(n)) return 'Main text';
  return name;
}

const isNumeric = (t) => /^\s*-?[\d.,]+(?:E[+-]?\d+)?\s*$/i.test(t);

function officeConfig(kind, name) {
  const n = name.toLowerCase();
  const where = whereFor(name);
  const attrWhere = (tag, an) => (/author|initials|displayname|userid|name/i.test(an) && /comment|person|author|ins|del|cm/i.test(tag)) ? 'Comments and authors' : (/descr|title/.test(an) ? 'Image descriptions' : where);
  if (n.endsWith('.rels')) {
    return { groups: new Set(), textTags: new Set(), where: 'Link targets', text: () => null, attrs: (tag, an, at) => (an === 'Target' && at.TargetMode === 'External') ? 'full' : null };
  }
  if (kind === 'docx') {
    return {
      groups: new Set(['w:p', 'w:del', 'w:moveFrom']), textTags: new Set(['w:t', 'w:delText']), where, attrWhere,
      text: (stack, t) => {
        const p = stack[stack.length - 1].name;
        if (p === 'w:instrText') return 'full';
        if (n.startsWith('word/') && !n.includes('glossary')) return isNumeric(t) ? null : 'full';
        return isNumeric(t) ? null : 'full';
      },
      attrs: (tag, an) => {
        if (/^(w:author|w15:author|w15:userId|descr|title|w:tooltip|w:instr)$/.test(an)) return 'full';
        if (an === 'name' && /(docPr|cNvPr)$/.test(tag)) return 'full';
        if (an === 'w:val' && /^w:(alias|tag|docVar)$/.test(tag)) return 'full';
        if (an === 'w:name' && tag === 'w:docVar') return null;
        return null;
      },
    };
  }
  if (kind === 'xlsx') {
    const isSheet = /xl\/worksheets\/|xl\/chartsheets\//.test(n);
    return {
      groups: new Set(['si', 'is', 'text']), textTags: new Set(['t']), where, attrWhere,
      text: (stack, t) => {
        const p = stack[stack.length - 1];
        const ln = local(p.name);
        if (ln === 'f' || (n.includes('workbook.xml') && ln === 'definedName')) return 'formula';
        if (ln === 'v') {
          const c = stack[stack.length - 2];
          if (isSheet) return c && c.attrs.t === 'str' ? 'full' : null;
          return isNumeric(t) ? null : 'full';
        }
        if (isNumeric(t)) return null;
        return 'full';
      },
      attrs: (tag, an, at) => {
        const lt = local(tag);
        if (lt === 'sheet' && an === 'name' && n.includes('workbook.xml')) return 'sheetname';
        if (lt === 'worksheetSource' && an === 'sheet') return 'sheetname';
        if (lt === 'tableColumn' && an === 'name') return 'full';
        if (lt === 'cacheField' && an === 'name') return 'full';
        if ((lt === 's' || lt === 'x') && an === 'v' && n.includes('pivotcache')) return 'full';
        if (lt === 'dataField' && an === 'name') return 'full';
        if (lt === 'person' && /^(displayName|userId)$/.test(an)) return 'full';
        if (lt === 'hyperlink' && /^(display|tooltip)$/.test(an)) return 'full';
        if (lt === 'cNvPr' && /^(descr|title|name)$/.test(an)) return 'full';
        if (lt === 'connection' && /^(name|description|odcFile|sourceFile)$/.test(an)) return 'full';
        if (lt === 'dbPr' && /^(connection|command)$/.test(an)) return 'full';
        if (lt === 'sheetName' && an === 'val') return 'sheetname';
        if (lt === 'definedName' && an === 'name') return null;
        return null;
      },
    };
  }
  if (kind === 'pptx') {
    return {
      groups: new Set(['a:p']), textTags: new Set(['a:t', 'a:fld']), where, attrWhere,
      text: (stack, t) => (isNumeric(t) ? null : 'full'),
      attrs: (tag, an) => {
        const lt = local(tag);
        if (lt === 'cNvPr' && /^(descr|title|name)$/.test(an)) return 'full';
        if ((lt === 'cmAuthor' || lt === 'author') && /^(name|userId)$/.test(an)) return 'full';
        return null;
      },
    };
  }
  // OpenDocument
  return {
    groups: new Set(['text:p', 'text:h']), textTags: '*', standaloneTags: new Set(['dc:creator', 'dc:date', 'meta:creation-date', 'text:note-citation']), where,
    text: (stack, t) => (isNumeric(t) ? null : 'full'),
    attrs: (tag, an) => {
      if (an === 'table:name' && tag === 'table:table') return 'sheetname';
      if (/^(svg:title|svg:desc|draw:name|office:string-value|xlink:title|meta:name)$/.test(an)) return 'full';
      if (an === 'xlink:href' && /^text:a$|^draw:a$/.test(tag)) return 'full';
      return null;
    },
  };
}

function detectOfficeKind(entries, fileName) {
  const names = new Set(entries.map((e) => e.name));
  if (names.has('word/document.xml')) return 'docx';
  if (names.has('xl/workbook.xml')) return 'xlsx';
  if (names.has('ppt/presentation.xml')) return 'pptx';
  const mt = entries.find((e) => e.name === 'mimetype');
  if (mt && /opendocument/.test(dec.decode(mt.data))) return 'odf';
  return null;
}

async function readOffice(name, bytes) {
  const entries = await readZip(bytes);
  const kind = detectOfficeKind(entries, name);
  if (!kind) throw new Error('This ZIP file is not a Word, Excel, PowerPoint or OpenDocument file.');
  const parts = [];
  const warnings = [];
  const media = [], embedded = [];
  let segs = [];
  for (const e of entries) {
    const ln = e.name.toLowerCase();
    const skipPart = /^\[content_types\]\.xml$|(^|\/)(theme\d*|fonttable|numbering|websettings|calcchain|manifest|tablestyles|presprops|viewprops)\.xml$/.test(ln)
      || (kind !== 'odf' && /(^|\/)styles\.xml$/.test(ln)) || (kind === 'odf' && /^settings\.xml$/.test(ln)) || (kind !== 'docx' && /(^|\/)settings\.xml$/.test(ln));
    if (/\.(xml|rels|vml)$/.test(ln) && !skipPart) {
      let xml = dec.decode(e.data);
      const cfg = officeConfig(kind, e.name);
      if (ln === 'word/settings.xml') { cfg.groups = new Set(); cfg.text = () => null; }
      const p = processXmlPart(xml, cfg, e.name);
      parts.push({ entry: e, ...p });
      segs.push(...p.segs);
      if (kind === 'xlsx' && /xl\/worksheets\/sheet\d+\.xml$/.test(ln)) scanNumberCells(xml, e.name, warnings);
    } else if (/(^|\/)(media|pictures)\//.test(ln) || /thumbnail/.test(ln)) {
      media.push(e);
    } else if (/embeddings\/|^object|vbaproject\.bin$|activex/.test(ln)) {
      embedded.push(e);
    }
  }
  const imgCount = media.filter((m) => !/thumbnail/i.test(m.name)).length;
  if (imgCount) warnings.push({ level: 'warn', text: `${imgCount} image${imgCount > 1 ? 's' : ''} inside this file ${imgCount > 1 ? 'were' : 'was'} not read. Pictures and screenshots can show names, faces or logos. Tick "Blank out images" or check them yourself.`, code: 'images' });
  for (const em of embedded) warnings.push({ level: 'warn', text: `Embedded item "${em.name.split('/').pop()}" was not checked. Open the file and remove it if it holds anything personal.`, code: 'embedded' });
  if (media.some((m) => /thumbnail/i.test(m.name))) warnings.push({ level: 'info', text: 'The preview thumbnail saved inside the file is replaced with a blank image.' });

  const baseSeg = nameSegment(name);
  const hintInfo = officeHints(kind, parts);
  for (const [pn, info] of hintInfo.phoneCols) {
    const w = warnings.find((x) => x.text.startsWith(pn.split('/').pop().replace('.xml', '') + ':'));
    if (w) { w.level = 'info'; w.text = `${pn.split('/').pop().replace('.xml', '')}: long numbers in the phone column${info.cols.size > 1 ? 's' : ''} (${[...info.cols].join(', ')}) are replaced with fictional numbers. Check any other long numbers yourself.`; }
  }
  return {
    name, kind, warnings, hints: hintInfo.hints,
    segments: [baseSeg, ...segs],
    async build(apply, opts = {}) {
      const ctx = { changedAttr: new Map() };
      const phoneCounter = { n: 0 };
      const out = [];
      const outSegs = [{ text: apply(baseSeg.text, 'full').text, where: 'File name', mode: 'full' }];
      const partMap = new Map(parts.map((p) => [p.entry.name, p]));
      for (const e of entries) {
        const p = partMap.get(e.name);
        if (p) {
          const r = rebuildXmlPart(p, apply, ctx);
          outSegs.push(...r.outSegs);
          let xmlOut = r.xml;
          const pc = hintInfo.phoneCols.get(e.name);
          if (pc) xmlOut = replacePhoneNumbers(xmlOut, pc, phoneCounter);
          out.push({ name: e.name, data: enc.encode(xmlOut) });
        } else if (/thumbnail/i.test(e.name) && blankFor(e.name)) {
          out.push({ name: e.name, data: blankFor(e.name) });
        } else if (opts.blankImages && /(^|\/)(media|pictures)\//i.test(e.name) && blankFor(e.name)) {
          out.push({ name: e.name, data: blankFor(e.name) });
        } else {
          out.push(e);
        }
      }
      if (kind === 'odf') {
        // mimetype must be first and stored
        const i = out.findIndex((x) => x.name === 'mimetype');
        if (i > 0) out.unshift(out.splice(i, 1)[0]);
      }
      const bytesOut = await writeZip(out, { store: false });
      return { bytes: bytesOut, name: outName(name, outSegs[0].text), outSegs };
    },
  };
}

function scanNumberCells(xml, partName, warnings) {
  const re = /<c\b([^>]*)>\s*(?:<f[^>]*>[\s\S]*?<\/f>|<f[^>]*\/>)?\s*<v>(\d{10,13})<\/v>/g;
  let m, refs = [];
  while ((m = re.exec(xml))) {
    if (/\st="/.test(m[1]) && !/\st="n"/.test(m[1])) continue;
    const d = m[2];
    if (/^(7\d{9}|[12]\d{9}|44\d{10})$/.test(d)) {
      const r = (m[1].match(/\sr="([A-Z]+\d+)"/) || [])[1];
      if (r) refs.push(r);
    }
  }
  if (refs.length) warnings.push({ level: 'warn', text: `${partName.split('/').pop().replace('.xml', '')}: ${refs.length} cell${refs.length > 1 ? 's' : ''} (${refs.slice(0, 5).join(', ')}${refs.length > 5 ? '…' : ''}) hold long numbers that may be phone or account numbers stored as numbers. They were not changed; check them.` });
}

// Column headers -> hints (people, organisations, places) for spreadsheets
const HEADER_TYPES = [
  [/^(first|given|fore)[\s_-]*name$|^forename$|^first$/i, 'first'],
  [/^(last|family|sur)[\s_-]*name$|^surname$|^last$/i, 'last'],
  [/(^|\b)(full[\s_-]*)?name$|^(contact|employee|staff|user|customer|client|candidate|applicant|owner|assignee|reporter|author|manager|requester|requestor|patient|member|person|attendee|approver|reviewer)([\s_-]*name)?$/i, 'person'],
  [/company|organi[sz]ation|employer|business|vendor|supplier|account[\s_-]*name|^client$|^customer$|entity|partner|firm/i, 'org'],
  [/^(town|city|county|region|state|locality)$/i, 'location'],
  [/address|street|line[\s_-]*[12]/i, 'address'],
];
function headerType(h) {
  const s = h.trim();
  if (!s || s.length > 40) return null;
  if (/e-?mail|phone|mobile|tel|date|id$|^id|number|no\.?$|count|total|amount|status|type/i.test(s) && !/name/i.test(s)) return null;
  for (const [re, t] of HEADER_TYPES) if (re.test(s)) return t;
  return null;
}
export function hintsFromRows(rows) {
  const hints = [];
  if (rows.length < 2) return hints;
  let hi = rows.findIndex((r) => r.filter((c) => c && c.trim()).length >= 2);
  if (hi < 0) return hints;
  const header = rows[hi];
  const types = header.map((h) => headerType(String(h || '')));
  if (!types.some(Boolean)) return hints;
  for (const r of rows.slice(hi + 1)) {
    let first = null, last = null;
    types.forEach((t, i) => {
      const v = String(r[i] || '').trim();
      if (!t || !v || /^\d+([.,]\d+)?$/.test(v)) return;
      if (t === 'first') first = v;
      else if (t === 'last') last = v;
      else hints.push({ type: t, value: v });
    });
    if (first || last) hints.push({ type: 'person', first, last });
  }
  return hints;
}

function officeHints(kind, parts) {
  const phoneCols = new Map();
  if (kind !== 'xlsx') return { hints: [], phoneCols };
  const ss = parts.find((p) => /xl\/sharedstrings\.xml$/i.test(p.entry.name));
  const strings = ss ? ss.segs.filter((s) => s.pieces.length && !s.pieces[0].attr).map((s) => s.text) : [];
  const hints = [];
  for (const p of parts.filter((x) => /xl\/worksheets\/sheet\d+\.xml$/i.test(x.entry.name))) {
    const xml = p.toks.join('');
    const rows = [];
    const cre = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let m;
    while ((m = cre.exec(xml))) {
      const ref = (m[1].match(/\sr="([A-Z]+)(\d+)"/) || []);
      if (!ref[1]) continue;
      const col = ref[1].split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const row = +ref[2] - 1;
      const t = (m[1].match(/\st="([^"]+)"/) || [])[1];
      const body = m[2] || '';
      let val = '';
      if (t === 's') { const v = (body.match(/<v>(\d+)<\/v>/) || [])[1]; if (v !== undefined) val = strings[+v] || ''; }
      else if (t === 'inlineStr') val = unescapeXml((body.match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || '');
      else if (t === 'str') val = unescapeXml((body.match(/<v>([\s\S]*?)<\/v>/) || [])[1] || '');
      if (row > 5000) break;
      (rows[row] = rows[row] || [])[col] = val;
    }
    const dense = rows.filter(Boolean).map((r) => Array.from(r, (x) => x || ''));
    hints.push(...hintsFromRows(dense));
    const hi = rows.findIndex((r) => r && r.filter((c) => c && String(c).trim()).length >= 2);
    if (hi >= 0) {
      const cols = new Set();
      Array.from(rows[hi], (h, i) => { if (h && /phone|mobile|^tel|telephone|contact number|^fax|cell/i.test(String(h).trim()) && String(h).length < 40) cols.add(colLetters(i)); });
      if (cols.size) phoneCols.set(p.entry.name, { cols, headerRow: hi + 1 });
    }
  }
  return { hints, phoneCols };
}
function colLetters(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function replacePhoneNumbers(xml, info, counter) {
  return xml.replace(/<c\b([^>]*?\sr="([A-Z]+)(\d+)"[^>]*)>(\s*)<v>(\d{9,15})<\/v>/g, (m, attrs, col, row, ws, num) => {
    if (!info.cols.has(col) || +row <= info.headerRow) return m;
    if (/\st="/.test(attrs) && !/\st="n"/.test(attrs)) return m;
    counter.n++;
    return `<c${attrs}>${ws}<v>${7700900000 + (counter.n % 1000)}</v>`;
  });
}

/* ------------------------------------------------------------------ */
/* Plain text, CSV                                                      */
/* ------------------------------------------------------------------ */

function parseCsv(text, delim) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
      if (rows.length > 20000) break;
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function decodeText(bytes) {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return { text: dec.decode(bytes.subarray(3)), bom: true };
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), bom: false, utf16: true };
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }; }
  catch { return { text: new TextDecoder('windows-1252').decode(bytes) }; }
}

function readText(name, bytes, ext) {
  const { text, bom } = decodeText(bytes);
  const warnings = [];
  let hints = [];
  if (ext === 'csv' || ext === 'tsv') hints = hintsFromRows(parseCsv(text, ext === 'tsv' ? '\t' : (text.split('\n')[0].split(';').length > text.split('\n')[0].split(',').length ? ';' : ',')));
  if (ext === 'rtf') warnings.push({ level: 'warn', text: 'RTF files are treated as plain text. Accented letters written as RTF codes may not be matched; check the result.' });
  const baseSeg = nameSegment(name);
  const seg = { id: 'text', text, where: 'Text', mode: 'full' };
  return {
    name, kind: 'text', warnings, hints, segments: [baseSeg, seg],
    async build(apply) {
      const r = apply(text, 'full');
      const n = apply(baseSeg.text, 'full').text;
      const body = enc.encode(r.text);
      const bytesOut = bom ? new Uint8Array([0xef, 0xbb, 0xbf, ...body]) : body;
      return { bytes: bytesOut, name: outName(name, n), outSegs: [{ text: n, where: 'File name', mode: 'full' }, { text: r.text, where: 'Text', mode: 'full' }], textOut: r.text };
    },
  };
}

/* ------------------------------------------------------------------ */
/* HTML                                                                 */
/* ------------------------------------------------------------------ */

const HTML_ATTRS = /^(href|src|title|alt|content|value|placeholder|label|data-[\w-]+|aria-label|cite|action|poster)$/i;
function htmlParts(html, prefix, where = 'Web page') {
  const toks = tokenize(html);
  const segs = [];
  let n = 0, inSkip = null;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t[0] === '<' && !t.startsWith('<!--') && !t.startsWith('<!')) {
      const ti = tagInfo(t);
      if (!ti) continue;
      const nm = ti.name.toLowerCase();
      if (inSkip) { if (ti.close && nm === inSkip) inSkip = null; continue; }
      if (!ti.close) {
        for (const [an, av] of Object.entries(attrsOf(t))) {
          if (!HTML_ATTRS.test(an) || !av.trim()) continue;
          if (an.toLowerCase() === 'src' && /^(cid:|data:)/i.test(av)) continue;
          segs.push({ id: `${prefix}#${n++}`, mode: 'full', where, pieces: [{ tok: i, attr: an, text: unescapeXml(av) }] });
        }
        if ((nm === 'script' || nm === 'style') && !ti.self) inSkip = nm;
      }
      continue;
    }
    if (t[0] === '<') continue;
    const text = inSkip ? t : unescapeXml(t);
    if (!text.trim()) continue;
    segs.push({ id: `${prefix}#${n++}`, mode: 'full', where: inSkip ? where + ' (scripts and styles)' : where, raw: !!inSkip, pieces: [{ tok: i, text }] });
  }
  for (const s of segs) s.text = s.pieces.map((p) => p.text).join('');
  return { toks, segs };
}
function rebuildHtml(part, apply) {
  const toks = part.toks.slice();
  const outSegs = [];
  for (const seg of part.segs) {
    const r = apply(seg.text, 'full');
    const p = seg.pieces[0];
    if (r.text !== seg.text) toks[p.tok] = p.attr ? setAttr(toks[p.tok], p.attr, r.text) : seg.raw ? r.text.replace(/<\//g, '<\\/') : escText(r.text);
    outSegs.push({ text: r.text, where: seg.where, mode: 'full' });
  }
  return { html: toks.join(''), outSegs };
}
// Plain-text view of HTML for detection context (names split across tags)
function htmlPlain(html) {
  return unescapeXml(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/?(p|div|li|tr|td|th|h\d|title|head|body|section|article|header|footer|nav|aside|table|ul|ol|blockquote|pre|main|figure|figcaption|dt|dd)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ');
}

function readHtml(name, bytes) {
  const { text } = decodeText(bytes);
  const part = htmlParts(text, 'html');
  const baseSeg = nameSegment(name);
  const ctxSeg = { id: 'html-plain', text: htmlPlain(text), where: 'Web page', mode: 'context' };
  return {
    name, kind: 'html', warnings: [], hints: [],
    segments: [baseSeg, ...part.segs, ctxSeg],
    async build(apply) {
      const r = rebuildHtml(part, apply);
      const n = apply(baseSeg.text, 'full').text;
      return { bytes: enc.encode(r.html), name: outName(name, n), outSegs: [{ text: n, where: 'File name', mode: 'full' }, ...r.outSegs] };
    },
  };
}

/* ------------------------------------------------------------------ */
/* Email (.eml)                                                        */
/* ------------------------------------------------------------------ */

function bytesToLatin1(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return s; }
function latin1ToBytes(s) { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; }
function decodeCharset(bytes, cs) {
  try { return new TextDecoder((cs || 'utf-8').toLowerCase().replace(/^(us-ascii|ascii)$/, 'utf-8')).decode(bytes); }
  catch { return new TextDecoder('utf-8').decode(bytes); }
}
function qpDecode(s) {
  const t = s.replace(/=\r?\n/g, '');
  const out = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '=' && /^[0-9A-F]{2}$/i.test(t.substr(i + 1, 2))) { out.push(parseInt(t.substr(i + 1, 2), 16)); i += 2; }
    else out.push(t.charCodeAt(i) & 255);
  }
  return new Uint8Array(out);
}
function b64Decode(s) {
  try { return latin1ToBytes(atob(s.replace(/[^A-Za-z0-9+/=]/g, ''))); } catch { return new Uint8Array(); }
}
function decodeWords(v) {
  return v.replace(/=\?([^?]+)\?([BQbq])\?([^?]*)\?=(\s+(?==\?))?/g, (m, cs, e, data) => {
    const bytes = e.toUpperCase() === 'B' ? b64Decode(data) : qpDecode(data.replace(/_/g, ' '));
    return decodeCharset(bytes, cs);
  });
}
function parseHeaders(block) {
  const lines = block.replace(/\r\n/g, '\n').split('\n');
  const hs = [];
  for (const l of lines) {
    if (/^[ \t]/.test(l) && hs.length) hs[hs.length - 1].value += ' ' + l.trim();
    else { const i = l.indexOf(':'); if (i > 0) hs.push({ name: l.slice(0, i).trim(), value: l.slice(i + 1).trim() }); }
  }
  return hs;
}
const hget = (hs, n) => (hs.find((h) => h.name.toLowerCase() === n) || {}).value || '';
function param(v, p) {
  const m = v.match(new RegExp(`${p}\\*?=\\s*(?:"([^"]*)"|([^;\\s]+))`, 'i'));
  if (!m) return '';
  let r = m[1] !== undefined ? m[1] : m[2];
  if (/^[\w-]+''/.test(r)) { try { r = decodeURIComponent(r.replace(/^[\w-]+''/, '')); } catch { /* keep */ } }
  return decodeWords(r);
}
function parseMime(raw, out) {
  const sep = raw.search(/\r?\n\r?\n/);
  const head = sep >= 0 ? raw.slice(0, sep) : raw;
  const body = sep >= 0 ? raw.slice(sep).replace(/^\r?\n\r?\n/, '') : '';
  const hs = parseHeaders(head);
  const ct = hget(hs, 'content-type') || 'text/plain';
  const type = ct.split(';')[0].trim().toLowerCase();
  const cte = hget(hs, 'content-transfer-encoding').toLowerCase();
  const disp = hget(hs, 'content-disposition');
  const fname = param(disp, 'filename') || param(ct, 'name');
  if (type.startsWith('multipart/')) {
    const b = param(ct, 'boundary');
    if (b) {
      const parts = body.split(new RegExp(`\\r?\\n?--${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:--)?[ \\t]*\\r?\\n?`));
      for (const p of parts.slice(1)) if (p.trim()) parseMime(p, out);
    }
    return hs;
  }
  let bytes = cte === 'base64' ? b64Decode(body) : cte === 'quoted-printable' ? qpDecode(body) : latin1ToBytes(body);
  if ((type === 'text/plain' || type === 'text/html') && !/attachment/i.test(disp) && !fname) {
    out.push({ type, text: decodeCharset(bytes, param(ct, 'charset')) });
  } else if (type === 'message/rfc822') {
    out.push({ type: 'text/plain', text: '----- Forwarded message -----\n' + decodeCharset(bytes, 'utf-8') });
  } else {
    out.push({ type: 'attachment', name: fname || 'unnamed', size: bytes.length, mime: type });
  }
  return hs;
}
const KEEP_HEADERS = ['From', 'To', 'Cc', 'Reply-To', 'Subject', 'Date'];
function encodeHeader(v) {
  return /^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${b64(enc.encode(v))}?=`;
}
function b64(bytes) { return btoa(bytesToLatin1(bytes)).replace(/.{76}/g, '$&\r\n'); }

function readEml(name, bytes) {
  const raw = bytesToLatin1(bytes);
  const parts = [];
  const hs = parseMime(raw, parts);
  const warnings = [];
  const segs = [nameSegment(name)];
  const headerSegs = [];
  for (const h of KEEP_HEADERS) {
    const v = hget(hs, h.toLowerCase());
    if (v) { const s = { id: 'h:' + h, text: decodeWords(v), where: 'Email headers', mode: 'full', header: h }; headerSegs.push(s); segs.push(s); }
  }
  const dropped = hs.filter((h) => !KEEP_HEADERS.map((x) => x.toLowerCase()).includes(h.name.toLowerCase()) && !/^(content-|mime-version)/i.test(h.name)).length;
  if (dropped) warnings.push({ level: 'info', text: `${dropped} technical header${dropped > 1 ? 's' : ''} (servers, IP addresses, message IDs, tracking) removed. Only From, To, Cc, Reply-To, Subject and Date are kept, anonymised.` });
  const bodies = [];
  parts.forEach((p, i) => {
    if (p.type === 'text/plain') { const s = { id: 'b' + i, text: p.text, where: 'Email body', mode: 'full' }; bodies.push({ kind: 'plain', seg: s }); segs.push(s); }
    else if (p.type === 'text/html') { const hp = htmlParts(p.text, 'html' + i, 'Email body (HTML)'); bodies.push({ kind: 'html', part: hp }); segs.push(...hp.segs, { id: 'hp' + i, text: htmlPlain(p.text), where: 'Email body (HTML)', mode: 'context' }); }
  });
  const atts = parts.filter((p) => p.type === 'attachment');
  const attSegs = atts.map((a, i) => ({ id: 'att' + i, text: a.name, where: 'Attachment names', mode: 'full' }));
  segs.push(...attSegs);
  if (atts.length) warnings.push({ level: 'warn', text: `${atts.length} attachment${atts.length > 1 ? 's' : ''} removed from the email. To anonymise ${atts.length > 1 ? 'them' : 'it'}, save ${atts.length > 1 ? 'them' : 'it'} and add ${atts.length > 1 ? 'them' : 'it'} as separate files.` });
  return {
    name, kind: 'eml', warnings, hints: [], segments: segs,
    async build(apply) {
      const outSegs = [];
      const n = apply(segs[0].text, 'full').text;
      outSegs.push({ text: n, where: 'File name', mode: 'full' });
      const lines = [];
      for (const s of headerSegs) { const r = apply(s.text, 'full'); outSegs.push({ text: r.text, where: s.where, mode: 'full' }); lines.push(`${s.header}: ${encodeHeader(r.text)}`); }
      const attNote = attSegs.map((s) => { const r = apply(s.text, 'full'); outSegs.push({ text: r.text, where: s.where, mode: 'full' }); return r.text; });
      const plain = [], html = [];
      for (const b of bodies) {
        if (b.kind === 'plain') { const r = apply(b.seg.text, 'full'); outSegs.push({ text: r.text, where: b.seg.where, mode: 'full' }); plain.push(r.text); }
        else { const r = rebuildHtml(b.part, apply); outSegs.push(...r.outSegs); html.push(r.html); }
      }
      if (attNote.length) {
        const note = '\n\n[Attachments removed: ' + attNote.join(', ') + ']';
        if (plain.length) plain[plain.length - 1] += note; else if (!html.length) plain.push(note.trim());
        if (html.length) html[html.length - 1] = html[html.length - 1].replace(/<\/body>/i, `<p>${escText(note.trim())}</p></body>`);
      }
      lines.push('MIME-Version: 1.0');
      const part = (type, text) => `Content-Type: ${type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(enc.encode(text))}`;
      let body;
      if (plain.length && html.length) {
        const bd = 'anonymised-' + Math.random().toString(36).slice(2);
        lines.push(`Content-Type: multipart/alternative; boundary="${bd}"`);
        body = `\r\n--${bd}\r\n${part('text/plain', plain.join('\n\n'))}\r\n--${bd}\r\n${part('text/html', html.join('\n'))}\r\n--${bd}--\r\n`;
        return { bytes: enc.encode(lines.join('\r\n') + '\r\n' + body), name: outName(name, n), outSegs };
      }
      const single = plain.length ? part('text/plain', plain.join('\n\n')) : part('text/html', html.join('\n'));
      return { bytes: enc.encode(lines.join('\r\n') + '\r\n' + single + '\r\n'), name: outName(name, n), outSegs };
    },
  };
}

/* ------------------------------------------------------------------ */
/* PDF (text only)                                                      */
/* ------------------------------------------------------------------ */

let pdfjsPromise = null;
export function preloadPdf() {
  if (typeof window === 'undefined') return null;
  if (!pdfjsPromise) {
    pdfjsPromise = import('../vendor/pdf.min.mjs').then((m) => {
      m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
      return m;
    });
  }
  return pdfjsPromise;
}
async function readPdf(name, bytes) {
  const pdfjs = await preloadPdf();
  if (!pdfjs) throw new Error('PDF reading is only available in the browser.');
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, stopAtErrors: false });
  const doc = await task.promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    let out = '', lastY = null;
    for (const it of tc.items) {
      if (!('str' in it)) continue;
      const y = it.transform ? it.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && !out.endsWith('\n')) out += '\n';
      else if (out && !out.endsWith('\n') && !out.endsWith(' ') && it.str && !it.str.startsWith(' ')) out += ' ';
      out += it.str;
      if (it.hasEOL) out += '\n';
      lastY = y;
    }
    pages.push(out.replace(/[ \t]+\n/g, '\n'));
    page.cleanup();
  }
  let meta = {};
  try { meta = (await doc.getMetadata()).info || {}; } catch { /* none */ }
  try { await (task.destroy ? task.destroy() : doc.destroy()); } catch { /* ignore */ }
  const warnings = [{ level: 'info', text: 'PDFs come back as plain text (.txt). Layout, images and form fields are not kept.' }];
  const total = pages.join('').trim().length;
  if (total < 30 * pages.length) warnings.push({ level: 'warn', text: 'Little or no text was found. This PDF may be a scan or a picture of text, which this tool cannot read. Nothing in the images was checked.' });
  const segs = [nameSegment(name)];
  pages.forEach((t, i) => segs.push({ id: 'p' + i, text: t, where: `Page ${i + 1}`, mode: 'full' }));
  for (const k of ['Author', 'Title', 'Subject', 'Keywords', 'Creator']) if (meta[k]) segs.push({ id: 'm' + k, text: String(meta[k]), where: 'PDF properties', mode: 'full' });
  return {
    name, kind: 'pdf', warnings, hints: [], segments: segs,
    async build(apply) {
      const n = apply(segs[0].text, 'full').text;
      const outSegs = [{ text: n, where: 'File name', mode: 'full' }];
      const body = segs.filter((s) => s.id[0] === 'p').map((s, i) => { const r = apply(s.text, 'full'); outSegs.push({ text: r.text, where: s.where, mode: 'full' }); return `--- Page ${i + 1} ---\n${r.text}`; }).join('\n\n');
      return { bytes: enc.encode(body), name: outName(name, n, '.txt'), outSegs, textOut: body };
    },
  };
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

function splitName(name) {
  const i = name.lastIndexOf('.');
  return i > 0 ? [name.slice(0, i), name.slice(i)] : [name, ''];
}
function nameSegment(name) { return { id: '__name', text: splitName(name)[0], where: 'File name', mode: 'full' }; }
function outName(orig, newBase, forceExt) {
  const ext = forceExt || splitName(orig)[1];
  const base = newBase.replace(/[\\/:*?"<>|\[\]]/g, '').replace(/\s+/g, ' ').trim() || 'document';
  return `${base} (anonymised)${ext}`;
}

export const SUPPORTED = ['docx', 'docm', 'dotx', 'xlsx', 'xlsm', 'xltx', 'pptx', 'pptm', 'potx', 'odt', 'ods', 'odp', 'pdf', 'eml', 'html', 'htm', 'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'log', 'xml', 'yaml', 'yml', 'ini', 'srt', 'vtt', 'rtf'];

export async function readFile(name, bytes) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'msg') throw new Error('Outlook .msg files cannot be read here. In Outlook, use File > Save As and choose .eml (or drag the email to your desktop on a Mac), then add that file.');
  if (ext === 'doc' || ext === 'xls' || ext === 'ppt') throw new Error(`Old .${ext} files are not supported. Open it and save as .${ext}x first.`);
  if (ext === 'pdf' || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return readPdf(name, bytes);
  if (isZip(bytes)) return readOffice(name, bytes);
  if (ext === 'eml') return readEml(name, bytes);
  if (ext === 'html' || ext === 'htm') return readHtml(name, bytes);
  if (SUPPORTED.includes(ext) || ext === '') return readText(name, bytes, ext);
  // Unknown extension: try as text if it decodes cleanly
  const sample = bytes.subarray(0, 4000);
  if (!sample.some((b) => b === 0)) return readText(name, bytes, ext);
  throw new Error(`.${ext} files are not supported.`);
}
