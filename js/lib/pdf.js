/* Lecture du texte d'un PDF, sur l'appareil, sans bibliothèque.

   Suffisant pour les relevés bancaires produits par un logiciel (pas pour les scans) :
   - objets directs et flux d'objets (ObjStm), filtre FlateDecode (DecompressionStream) ;
   - polices simples (WinAnsi, Differences) et composites (Type0) avec leur table ToUnicode ;
   - opérateurs de texte (Tf, Td, TD, Tm, T*, Tj, TJ, ', ") et matrices (cm, q, Q), formulaires (Do).
   Renvoie des lignes reconstruites : { page, y, segments: [{ x, xEnd, text }], text }. */
import { L } from './i18n.js';

const latin1 = new TextDecoder('latin1');
const WHITE = new Set([' ', '\n', '\r', '\t', '\f', '\0']);
const DELIM = new Set(['(', ')', '<', '>', '[', ']', '{', '}', '/', '%']);

/* ---------- Lexique ---------- */

function readLiteral(s, i) {
  let depth = 1;
  let out = '';
  i += 1;
  while (i < s.length && depth > 0) {
    const c = s[i];
    if (c === '\\') {
      const n = s[i + 1];
      const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
      if (n in map) {
        out += map[n];
        i += 2;
      } else if (n >= '0' && n <= '7') {
        let oct = '';
        let j = i + 1;
        while (j < i + 4 && s[j] >= '0' && s[j] <= '7') oct += s[j++];
        out += String.fromCharCode(parseInt(oct, 8) & 0xff);
        i = j;
      } else if (n === '\r' || n === '\n') {
        i += n === '\r' && s[i + 2] === '\n' ? 3 : 2;
      } else {
        i += 1;
      }
      continue;
    }
    if (c === '(') depth += 1;
    if (c === ')') {
      depth -= 1;
      if (depth === 0) break;
    }
    out += c;
    i += 1;
  }
  return [out, i + 1];
}

function readHex(s, i) {
  const end = s.indexOf('>', i);
  let hex = s.slice(i + 1, end < 0 ? s.length : end).replace(/[^0-9a-fA-F]/g, '');
  if (hex.length % 2) hex += '0';
  let out = '';
  for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt(hex.slice(k, k + 2), 16));
  return [out, end < 0 ? s.length : end + 1];
}

function decodeName(n) {
  return n.replace(/#([0-9a-fA-F]{2})/g, (_, x) => String.fromCharCode(parseInt(x, 16)));
}

/** Jetons d'une chaîne PDF : { t: 'num'|'name'|'str'|'op'|'<<'|'>>'|'['|']' , v }. */
function tokenize(s) {
  const out = [];
  let i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    if (WHITE.has(c)) { i++; continue; }
    if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (c === '/') {
      let j = i + 1;
      while (j < n && !WHITE.has(s[j]) && !DELIM.has(s[j])) j++;
      out.push({ t: 'name', v: decodeName(s.slice(i + 1, j)) });
      i = j;
      continue;
    }
    if (c === '(') { const [v, j] = readLiteral(s, i); out.push({ t: 'str', v }); i = j; continue; }
    if (c === '<') {
      if (s[i + 1] === '<') { out.push({ t: '<<' }); i += 2; continue; }
      const [v, j] = readHex(s, i);
      out.push({ t: 'str', v });
      i = j;
      continue;
    }
    if (c === '>' && s[i + 1] === '>') { out.push({ t: '>>' }); i += 2; continue; }
    if (c === '[' || c === ']') { out.push({ t: c }); i++; continue; }
    if (DELIM.has(c)) { i++; continue; }
    let j = i;
    while (j < n && !WHITE.has(s[j]) && !DELIM.has(s[j])) j++;
    const word = s.slice(i, j);
    i = j;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) out.push({ t: 'num', v: parseFloat(word) });
    else {
      out.push({ t: 'op', v: word });
      if (word === 'ID') {
        // Image en ligne : on saute ses données jusqu'à « EI ».
        const m = /\sEI(?=\s|$)/g;
        m.lastIndex = i;
        const r = m.exec(s);
        i = r ? r.index + 3 : n;
      }
    }
  }
  return out;
}

/** Valeur PDF à partir des jetons : dictionnaire (objet JS), tableau, référence { ref }, nom { name }… */
function parseValue(toks, pos) {
  const t = toks[pos];
  if (!t) return [null, pos + 1];
  if (t.t === '<<') {
    const dict = {};
    pos += 1;
    while (pos < toks.length && toks[pos].t !== '>>') {
      const key = toks[pos];
      if (key.t !== 'name') { pos += 1; continue; }
      const [v, next] = parseValue(toks, pos + 1);
      dict[key.v] = v;
      pos = next;
    }
    return [dict, pos + 1];
  }
  if (t.t === '[') {
    const arr = [];
    pos += 1;
    while (pos < toks.length && toks[pos].t !== ']') {
      const [v, next] = parseValue(toks, pos);
      arr.push(v);
      pos = next;
    }
    return [arr, pos + 1];
  }
  if (t.t === 'num') {
    const a = toks[pos + 1];
    const b = toks[pos + 2];
    if (a?.t === 'num' && b?.t === 'op' && b.v === 'R') return [{ ref: t.v }, pos + 3];
    return [t.v, pos + 1];
  }
  if (t.t === 'name') return [{ name: t.v }, pos + 1];
  if (t.t === 'str') return [{ str: t.v }, pos + 1];
  return [t.v, pos + 1];
}

const parseObject = (text) => parseValue(tokenize(text), 0)[0];

/* ---------- Structure du fichier ---------- */

async function inflate(data) {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
  } catch (e) {
    if (!total) throw e; // fin de flux abîmée : on garde ce qui a été lu
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

const nameOf = (v) => (v && typeof v === 'object' && 'name' in v ? v.name : null);

function readObjects(bytes, src) {
  const objects = new Map();
  const re = /(\d+)\s+(\d+)\s+obj\b/g;
  let m;
  while ((m = re.exec(src))) {
    const num = Number(m[1]);
    const start = m.index + m[0].length;
    const streamAt = src.slice(start, start + 4096).search(/(?:>>|\s)stream(\r\n|\n|\r)/);
    const endAt = src.indexOf('endobj', start);
    let body;
    let raw = null;
    let next;
    if (streamAt >= 0 && (endAt < 0 || start + streamAt < endAt)) {
      const kw = src.indexOf('stream', start + streamAt);
      body = src.slice(start, kw);
      let dataStart = kw + 6;
      if (src[dataStart] === '\r') dataStart++;
      if (src[dataStart] === '\n') dataStart++;
      const lenMatch = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(body);
      let dataEnd = lenMatch ? dataStart + Number(lenMatch[1]) : -1;
      if (dataEnd < 0 || !/^\s*endstream/.test(src.slice(dataEnd, dataEnd + 24))) {
        dataEnd = src.indexOf('endstream', dataStart);
        while (dataEnd > dataStart && (src[dataEnd - 1] === '\n' || src[dataEnd - 1] === '\r')) dataEnd--;
      }
      raw = bytes.subarray(dataStart, dataEnd);
      const end = src.indexOf('endobj', dataEnd);
      next = end < 0 ? src.length : end + 6;
    } else {
      body = src.slice(start, endAt < 0 ? src.length : endAt);
      next = endAt < 0 ? src.length : endAt + 6;
    }
    objects.set(num, { body, raw, value: undefined, data: undefined });
    re.lastIndex = next;
  }
  return objects;
}

class Doc {
  constructor(bytes) {
    this.bytes = bytes;
    this.src = latin1.decode(bytes);
    this.objects = readObjects(bytes, this.src);
  }

  value(num) {
    const o = this.objects.get(num);
    if (!o) return null;
    if (o.value === undefined) {
      try {
        o.value = parseObject(o.body);
      } catch {
        o.value = null;
      }
    }
    return o.value;
  }

  resolve(v) {
    let guard = 0;
    while (v && typeof v === 'object' && 'ref' in v && guard++ < 20) v = this.value(v.ref);
    return v;
  }

  async stream(num) {
    const o = this.objects.get(num);
    if (!o || !o.raw) return null;
    if (o.data === undefined) {
      const dict = this.value(num) || {};
      const filters = [].concat(this.resolve(dict.Filter) || []).map(nameOf);
      let data = o.raw;
      for (const f of filters) {
        if (f === 'FlateDecode' || f === 'Fl') data = await inflate(data);
        else if (f) { data = null; break; } // autre filtre : illisible ici
      }
      o.data = data;
    }
    return o.data;
  }

  /** Les objets rangés dans des flux d'objets (PDF récents). */
  async loadObjectStreams() {
    for (const [num] of [...this.objects]) {
      const dict = this.value(num);
      if (!dict || nameOf(dict.Type) !== 'ObjStm') continue;
      const data = await this.stream(num);
      if (!data) continue;
      const text = latin1.decode(data);
      const first = Number(this.resolve(dict.First)) || 0;
      const header = text.slice(0, first).trim().split(/\s+/).map(Number);
      for (let k = 0; k + 1 < header.length; k += 2) {
        const objNum = header[k];
        const off = first + header[k + 1];
        const end = k + 3 < header.length ? first + header[k + 3] : text.length;
        if (!this.objects.has(objNum)) this.objects.set(objNum, { body: text.slice(off, end), raw: null, value: undefined, data: undefined });
      }
    }
  }

  pages() {
    const out = [];
    const rootRefs = [...this.src.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)];
    const walk = (node, inherited, depth = 0) => {
      const n = this.resolve(node);
      if (!n || depth > 30) return;
      const resources = n.Resources !== undefined ? n.Resources : inherited;
      if (nameOf(n.Type) === 'Pages' || Array.isArray(this.resolve(n.Kids))) {
        for (const kid of this.resolve(n.Kids) || []) walk(kid, resources, depth + 1);
      } else {
        out.push({ dict: n, resources });
      }
    };
    if (rootRefs.length) {
      const root = this.value(Number(rootRefs.at(-1)[1]));
      if (root?.Pages) walk(root.Pages, null);
    }
    if (!out.length) {
      for (const [num] of this.objects) {
        const d = this.value(num);
        if (d && nameOf(d.Type) === 'Page') out.push({ dict: d, resources: d.Resources });
      }
    }
    return out;
  }
}

/* ---------- Polices ---------- */

const GLYPHS = {
  space: ' ', period: '.', comma: ',', hyphen: '-', minus: '-', colon: ':', semicolon: ';', slash: '/', dollar: '$',
  euro: '€', percent: '%', parenleft: '(', parenright: ')', ampersand: '&', asterisk: '*', plus: '+', numbersign: '#',
  at: '@', underscore: '_', quoteright: '’', quotesingle: "'", quotedbl: '"', exclam: '!', question: '?', equal: '=',
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  eacute: 'é', egrave: 'è', ecircumflex: 'ê', edieresis: 'ë', agrave: 'à', acircumflex: 'â', ccedilla: 'ç',
  ocircumflex: 'ô', ucircumflex: 'û', ugrave: 'ù', icircumflex: 'î', idieresis: 'ï', Eacute: 'É', Egrave: 'È',
  Agrave: 'À', Ccedilla: 'Ç', endash: '–', emdash: '—', bullet: '•', nbspace: ' ', degree: '°', sterling: '£',
};

function glyphChar(name) {
  if (name.length === 1) return name;
  if (GLYPHS[name]) return GLYPHS[name];
  const uni = /^uni([0-9A-Fa-f]{4})/.exec(name);
  if (uni) return String.fromCharCode(parseInt(uni[1], 16));
  return '';
}

function utf16(hex) {
  let out = '';
  for (let k = 0; k + 4 <= hex.length; k += 4) out += String.fromCharCode(parseInt(hex.slice(k, k + 4), 16));
  if (hex.length === 2) out = String.fromCharCode(parseInt(hex, 16));
  return out;
}

const strHex = (s) => [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');

/** Table ToUnicode : codes (en hexadécimal) → texte. */
function parseCMap(text) {
  const map = new Map();
  const lengths = new Set();
  for (const block of text.matchAll(/begincodespacerange([\s\S]*?)endcodespacerange/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>/g)) lengths.add(m[1].length / 2);
  }
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) {
      map.set(m[1].toLowerCase(), utf16(m[2]));
      lengths.add(m[1].length / 2);
    }
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      const lo = parseInt(m[1], 16);
      const hi = parseInt(m[2], 16);
      const width = m[1].length;
      lengths.add(width / 2);
      if (hi - lo > 65535) continue;
      if (m[3].startsWith('[')) {
        const items = [...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((x) => x[1]);
        items.forEach((u, k) => map.set((lo + k).toString(16).padStart(width, '0'), utf16(u)));
      } else {
        const base = m[3].slice(1, -1);
        const head = base.slice(0, -4);
        const last = parseInt(base.slice(-4) || '0', 16);
        for (let c = lo; c <= hi; c++) {
          map.set(c.toString(16).padStart(width, '0'), utf16(head + (last + c - lo).toString(16).padStart(4, '0')));
        }
      }
    }
  }
  return { map, lengths: [...lengths].filter((x) => x === 1 || x === 2).sort((a, b) => b - a) };
}

const win1252 = new TextDecoder('windows-1252');

async function loadFont(doc, ref) {
  const f = doc.resolve(ref) || {};
  const subtype = nameOf(f.Subtype);
  const composite = subtype === 'Type0';
  const font = { composite, codeLen: composite ? 2 : 1, cmap: null, diff: null, widths: null, first: 0, dw: composite ? 1000 : 500, cid: null };

  if (f.ToUnicode && 'ref' in f.ToUnicode) {
    const data = await doc.stream(f.ToUnicode.ref);
    if (data) font.cmap = parseCMap(latin1.decode(data));
  }
  if (composite) {
    const desc = doc.resolve((doc.resolve(f.DescendantFonts) || [])[0]) || {};
    font.dw = Number(doc.resolve(desc.DW)) || 1000;
    const w = doc.resolve(desc.W);
    if (Array.isArray(w)) {
      font.cid = new Map();
      for (let k = 0; k < w.length;) {
        const a = doc.resolve(w[k]);
        const b = doc.resolve(w[k + 1]);
        if (Array.isArray(b)) {
          b.forEach((x, n) => font.cid.set(a + n, Number(doc.resolve(x)) || font.dw));
          k += 2;
        } else {
          const width = Number(doc.resolve(w[k + 2])) || font.dw;
          for (let c = a; c <= b && c - a < 65536; c++) font.cid.set(c, width);
          k += 3;
        }
      }
    }
  } else {
    font.first = Number(doc.resolve(f.FirstChar)) || 0;
    const widths = doc.resolve(f.Widths);
    if (Array.isArray(widths)) font.widths = widths.map((x) => Number(doc.resolve(x)) || 0);
    const enc = doc.resolve(f.Encoding);
    const diffs = enc && typeof enc === 'object' ? doc.resolve(enc.Differences) : null;
    if (Array.isArray(diffs)) {
      font.diff = new Map();
      let code = 0;
      for (const d of diffs) {
        const v = doc.resolve(d);
        if (typeof v === 'number') code = v;
        else if (nameOf(v)) font.diff.set(code++, glyphChar(nameOf(v)));
      }
    }
  }
  return font;
}

/** Décode une chaîne montrée par Tj : renvoie [{ text, width (1/1000), isSpace }]. */
function decodeString(font, s) {
  const out = [];
  let i = 0;
  const lens = font.cmap?.lengths?.length ? font.cmap.lengths : [font.codeLen];
  while (i < s.length) {
    let len = lens[lens.length - 1];
    let text = null;
    let code = 0;
    for (const l of lens) {
      const hex = strHex(s.slice(i, i + l));
      if (font.cmap?.map.has(hex)) {
        len = l;
        text = font.cmap.map.get(hex);
        break;
      }
    }
    for (let k = 0; k < len; k++) code = code * 256 + (s.charCodeAt(i + k) || 0);
    if (text === null) {
      if (font.composite) text = '';
      else if (font.diff?.has(code)) text = font.diff.get(code);
      else text = win1252.decode(new Uint8Array([code]));
    }
    let width;
    if (font.composite) width = font.cid?.get(code) ?? font.dw;
    else width = font.widths?.[code - font.first] || font.dw;
    out.push({ text, width, isSpace: len === 1 && code === 32 });
    i += len;
  }
  return out;
}

/* ---------- Lecture des pages ---------- */

const mul = (a, b) => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];
const ID = [1, 0, 0, 1, 0, 0];

async function runContent(doc, content, resources, ctm0, items, depth, fontCache) {
  const res = doc.resolve(resources) || {};
  const fontsDict = doc.resolve(res.Font) || {};
  const xobjects = doc.resolve(res.XObject) || {};
  const getFont = async (name) => {
    const ref = fontsDict[name];
    const key = ref && 'ref' in ref ? `r${ref.ref}` : `n${name}${depth}`;
    if (!fontCache.has(key)) fontCache.set(key, await loadFont(doc, ref));
    return fontCache.get(key);
  };

  let ctm = ctm0;
  const stack = [];
  let tm = ID;
  let tlm = ID;
  let font = null;
  let size = 10;
  let leading = 0;
  let charSpace = 0;
  let wordSpace = 0;
  let hScale = 1;
  let rise = 0;
  let operands = [];

  const toks = tokenize(content);
  const show = (str) => {
    if (!font) return;
    const glyphs = decodeString(font, str);
    const m = mul(tm, ctm);
    const scale = Math.hypot(m[2], m[3]) || 1;
    let text = '';
    let advance = 0;
    for (const g of glyphs) {
      text += g.text;
      advance += ((g.width / 1000) * size + charSpace + (g.isSpace ? wordSpace : 0)) * hScale;
    }
    const start = mul([1, 0, 0, 1, 0, rise], m);
    const endM = mul([1, 0, 0, 1, advance, rise], m);
    if (text) items.push({ x: start[4], y: start[5], xEnd: endM[4], size: size * scale, text });
    tm = mul([1, 0, 0, 1, advance, 0], tm);
  };

  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.t !== 'op') {
      if (t.t === '[' || t.t === '<<') {
        const [v, next] = parseValue(toks, k);
        operands.push(v);
        k = next - 1;
      } else {
        operands.push(t.t === 'str' ? { str: t.v } : t.t === 'name' ? { name: t.v } : t.v);
      }
      continue;
    }
    const o = operands;
    const num = (i) => Number(o[i]) || 0;
    switch (t.v) {
      case 'q': stack.push(ctm); break;
      case 'Q': ctm = stack.pop() || ctm0; break;
      case 'cm': ctm = mul([num(0), num(1), num(2), num(3), num(4), num(5)], ctm); break;
      case 'BT': tm = tlm = ID; break;
      case 'Tf': font = await getFont(nameOf(o[0])); size = num(1); break;
      case 'TL': leading = num(0); break;
      case 'Tc': charSpace = num(0); break;
      case 'Tw': wordSpace = num(0); break;
      case 'Tz': hScale = num(0) / 100; break;
      case 'Ts': rise = num(0); break;
      case 'Td': tlm = mul([1, 0, 0, 1, num(0), num(1)], tlm); tm = tlm; break;
      case 'TD': leading = -num(1); tlm = mul([1, 0, 0, 1, num(0), num(1)], tlm); tm = tlm; break;
      case 'Tm': tlm = [num(0), num(1), num(2), num(3), num(4), num(5)]; tm = tlm; break;
      case 'T*': tlm = mul([1, 0, 0, 1, 0, -leading], tlm); tm = tlm; break;
      case 'Tj': if (o[0]?.str !== undefined) show(o[0].str); break;
      case "'": tlm = mul([1, 0, 0, 1, 0, -leading], tlm); tm = tlm; if (o[0]?.str !== undefined) show(o[0].str); break;
      case '"': wordSpace = num(0); charSpace = num(1); tlm = mul([1, 0, 0, 1, 0, -leading], tlm); tm = tlm; if (o[2]?.str !== undefined) show(o[2].str); break;
      case 'TJ':
        for (const part of Array.isArray(o[0]) ? o[0] : []) {
          if (part && part.str !== undefined) show(part.str);
          else if (typeof part === 'number') {
            const shift = (-part / 1000) * size * hScale;
            tm = mul([1, 0, 0, 1, shift, 0], tm);
            if (part < -180 && items.length) items[items.length - 1].gapAfter = true;
          }
        }
        break;
      case 'Do': {
        const ref = xobjects[nameOf(o[0])];
        const x = doc.resolve(ref);
        if (depth < 4 && x && nameOf(x.Subtype) === 'Form' && ref && 'ref' in ref) {
          const data = await doc.stream(ref.ref);
          const matrix = Array.isArray(x.Matrix) ? x.Matrix.map((v) => Number(doc.resolve(v)) || 0) : ID;
          if (data) await runContent(doc, latin1.decode(data), x.Resources || resources, mul(matrix, ctm), items, depth + 1, fontCache);
        }
        break;
      }
      default:
        break;
    }
    operands = [];
  }
}

/** Regroupe les morceaux de texte en lignes (même hauteur), puis en segments (colonnes). */
function buildLines(items, page) {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const it of sorted) {
    const tol = Math.max(1.5, it.size * 0.35);
    const row = rows.find((r) => Math.abs(r.y - it.y) <= tol);
    if (row) row.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) => {
      const its = r.items.sort((a, b) => a.x - b.x);
      const segments = [];
      for (const it of its) {
        const last = segments.at(-1);
        const gap = last ? it.x - last.xEnd : Infinity;
        const em = it.size || 10;
        if (last && gap < em * 1.2) {
          last.text += gap > em * 0.18 || last.gapAfter ? ` ${it.text}` : it.text;
          last.xEnd = Math.max(last.xEnd, it.xEnd);
          last.gapAfter = it.gapAfter;
        } else {
          segments.push({ x: it.x, xEnd: it.xEnd, text: it.text, gapAfter: it.gapAfter });
        }
      }
      const clean = segments
        .map((sg) => ({ x: Math.round(sg.x), xEnd: Math.round(sg.xEnd), text: sg.text.replace(/\s+/g, ' ').trim() }))
        .filter((sg) => sg.text);
      return { page, y: Math.round(r.y), segments: clean, text: clean.map((sg) => sg.text).join('   ') };
    })
    .filter((l) => l.segments.length);
}

export async function pdfLines(buffer) {
  const bytes = new Uint8Array(buffer);
  const doc = new Doc(bytes);
  if (!doc.src.slice(0, 1024).includes('%PDF')) throw new Error(L('Ce fichier n’est pas un PDF.', 'This file isn’t a PDF.'));
  if (/\/Encrypt\s+(\d+\s+\d+\s+R|<<)/.test(doc.src)) {
    throw new Error(L('Ce PDF est protégé par un mot de passe. Télécharge-le sans protection depuis ta banque, ou colle son texte.', 'This PDF is password-protected. Download it without protection from your bank, or paste its text.'));
  }
  await doc.loadObjectStreams();
  const lines = [];
  const fontCache = new Map();
  const pages = doc.pages();
  for (let p = 0; p < pages.length; p++) {
    const { dict, resources } = pages[p];
    const contents = [].concat(dict.Contents || []).map((c) => (c && 'ref' in c ? c.ref : null)).filter(Boolean);
    let text = '';
    for (const ref of contents) {
      const data = await doc.stream(ref);
      if (data) text += latin1.decode(data) + '\n';
    }
    const items = [];
    await runContent(doc, text, resources, ID, items, 0, fontCache);
    lines.push(...buildLines(items, p + 1));
  }
  if (!lines.length) {
    throw new Error(L('Je ne trouve pas de texte dans ce PDF : c’est peut-être une image scannée. Essaie le relevé téléchargé depuis le site de ta banque.', 'I can’t find any text in this PDF: it may be a scanned image. Try the statement downloaded from your bank’s website.'));
  }
  return lines;
}

/** Lignes à partir d'un texte collé : une ligne par ligne, les colonnes séparées par 2 espaces ou une tabulation. */
export function textLines(text) {
  return String(text)
    .split(/\r?\n/)
    .map((line, i) => {
      const parts = line.split(/\t| {2,}/).map((t) => t.trim()).filter(Boolean);
      let x = 0;
      const segments = parts.map((t) => {
        const sg = { x, xEnd: x + t.length * 6, text: t };
        x += t.length * 6 + 30;
        return sg;
      });
      return { page: 1, y: -i, segments, text: parts.join('   ') };
    })
    .filter((l) => l.segments.length);
}
