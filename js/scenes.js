/* =====================================================================
   SCENES — раскладки единого пула атомов для каждой точки статьи.
   Здесь нет ни одного «нового» объекта: каждая функция только говорит,
   КАК должны выглядеть и ГДЕ стоять уже существующие элементы.
   ===================================================================== */

/* ---------- палитра ---------- */
export const COL = {
  violet: [167, 139, 250], sky: [56, 189, 248], amber: [251, 191, 36], mint: [94, 234, 212],
  coral: [251, 113, 133], pink: [244, 114, 182], slate: [148, 163, 184], white: [241, 245, 249]
};
const tint = (c, a) => [c[0], c[1], c[2], a];
const lite = (c, m = 0.6) => [Math.round(c[0] + (255 - c[0]) * m), Math.round(c[1] + (255 - c[1]) * m), Math.round(c[2] + (255 - c[2]) * m), 1];
const LINE = [148, 163, 184, 0.5];
const ACT = tint(COL.mint, 0.95);

/* ---------- мини-лексер Python: код собирается из атомов-токенов ---------- */
const KW = new Set(['for', 'in', 'while', 'if', 'else', 'break', 'continue']);
const RE = /"[^"]*"|[A-Za-z_]\w*\(?|\d+|\+=|==|\):?|-\d+|[^\s\w]/g;
function kindOf(t) {
  if (t[0] === '"') return 'str';
  if (/^-?\d/.test(t)) return 'num';
  if (t.endsWith('(')) return 'fn';
  if (KW.has(t)) return 'kw';
  if (/^[A-Za-z_]/.test(t)) return 'id';
  return 'pun';
}
function lex(src) {
  const ind = src.length - src.trimStart().length;
  const toks = (src.trim().match(RE) || []).map(t => ({ t, kind: kindOf(t) }));
  return { ind, toks };
}
const tokW = (t, fs) => Math.max(fs * 1.15, [...t].length * fs * 0.6 + fs * 0.72);
const KC = { kw: COL.violet, id: COL.sky, num: COL.amber, fn: COL.mint, str: COL.pink, pun: COL.slate };
function tokStyle(kind, hl, override) {
  const c = override || KC[kind];
  const pun = kind === 'pun' && !override;
  return {
    fill: tint(c, hl ? 0.4 : pun ? 0.07 : 0.16),
    stroke: tint(c, hl ? 1 : pun ? 0.22 : 0.5),
    tc: lite(c, pun ? 0.72 : 0.6), glow: hl ? 0.9 : 0
  };
}

/** Код как набор атомов-токенов. */
export function code(S, pre, lines, x, y, fs, o = {}) {
  const lh = o.lh || fs * 1.7, h = fs * 1.5, gap = fs * 0.2, cw = fs * 0.6;
  const pos = {}; let right = 0;
  lines.forEach((src, li) => {
    if (!src) return;
    const { ind, toks } = lex(src);
    const ws = toks.map(t => tokW(t.t, fs));
    const total = ws.reduce((a, b) => a + b, 0) + gap * (toks.length - 1) + ind * cw;
    let cx = o.cx !== undefined ? o.cx - total / 2 + ind * cw : x + ind * cw;
    const cy = y + li * lh;
    toks.forEach((tk, ti) => {
      const id = `${li}.${ti}`;
      const key = (o.keys && o.keys[id]) || `${pre}.${id}`;
      const hl = !!(o.hl && o.hl(li, ti, tk));
      const dim = o.hl && o.dimNon && !hl ? 0.42 : 1;
      const la = o.lineA ? (o.lineA[li] ?? 1) : 1;
      const st = tokStyle(tk.kind, hl, o.recolor && o.recolor[id]);
      S.put(key, { x: cx + ws[ti] / 2, y: cy, w: ws[ti], h, rp: fs * 0.32, label: tk.t, fs, ...st, a: dim * la * (o.a ?? 1), z: hl ? 3 : 2 }, o.from && o.from[id]);
      pos[id] = { x: cx + ws[ti] / 2, y: cy, w: ws[ti], h };
      cx += ws[ti] + gap;
    });
    right = Math.max(right, cx);
  });
  return { pos, right, lh, h };
}

/* ---------- примитивы раскладки ---------- */
export function panel(S, key, x, y, w, h, label, o = {}) {
  const fs = o.fs || 14;
  S.put(key, {
    x, y, w, h, rp: o.rp ?? 18, fill: o.fill || [255, 255, 255, 0.035], stroke: o.stroke || [255, 255, 255, 0.13],
    tc: o.tc || [148, 163, 184, 1], label: label || '', fs, ly: o.center ? 0 : -h / 2 + fs * 1.35 + 6,
    z: 0, a: o.a ?? 1, glow: o.glow || 0, mono: o.mono ?? 1, rot: o.rot || 0
  }, o.from);
}
export function pill(S, key, x, y, w, h, label, c, o = {}) {
  S.put(key, {
    x, y, w, h, rp: o.rp ?? h / 2, fill: tint(c, o.fa ?? 0.16), stroke: tint(c, o.sa ?? 0.6), tc: lite(c, 0.55),
    label, fs: o.fs || 20, glow: o.glow || 0, mono: o.mono ?? 1, a: o.a ?? 1, z: o.z ?? 2, bold: o.bold ?? 0,
    rot: o.rot || 0, lrot: o.lrot || 0
  }, o.from);
}
export function seg(S, key, x1, y1, x2, y2, o = {}) {
  const dx = x2 - x1, dy = y2 - y1, c = o.c || LINE;
  S.put(key, {
    x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: Math.hypot(dx, dy), h: o.th || 3, rot: Math.atan2(dy, dx) * 180 / Math.PI,
    r: 1, fill: c, stroke: [c[0], c[1], c[2], 0], glow: o.glow || 0, z: 1, a: o.a ?? 1
  }, o.from);
}
export function arrow(S, key, pts, o = {}) {
  const c = o.c || LINE, n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const [x1, y1] = pts[i]; let [x2, y2] = pts[i + 1];
    if (i === n - 2) { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1; x2 -= dx / l * 12; y2 -= dy / l * 12; }
    seg(S, `${key}.s${i}`, x1, y1, x2, y2, o);
  }
  const [px, py] = pts[n - 2], [qx, qy] = pts[n - 1];
  const ang = Math.atan2(qy - py, qx - px);
  S.put(`${key}.h`, {
    x: qx - Math.cos(ang) * 9, y: qy - Math.sin(ang) * 9, w: 18, h: 16, rot: ang * 180 / Math.PI, sh: 1, r: 0,
    fill: c, stroke: [c[0], c[1], c[2], 0], glow: o.glow || 0, z: 1, a: o.a ?? 1
  });
}
function ring(S, pre, cx, cy, R, n, o = {}) {
  const cols = [COL.mint, COL.amber, COL.violet, COL.sky, COL.coral, COL.pink];
  const size = o.size || 58, k = o.k ?? 0.12;
  for (let j = 0; j < n; j++) {
    const c = cols[(j + (o.shift || 0)) % cols.length], a0 = j / n * 360 - 90;
    const lab = o.labels ? o.labels[j] : '';
    S.put(`${pre}${j}`, {
      x: cx + R * Math.cos(a0 * Math.PI / 180), y: cy + R * Math.sin(a0 * Math.PI / 180), w: size, h: size, rp: size * 0.3,
      fill: tint(c, 0.2), stroke: tint(c, 0.85), tc: lite(c, 0.6), label: lab, fs: o.fs || 24, glow: o.glow ?? 0.35,
      anim: d => { const a = (a0 + d * k) * Math.PI / 180; return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }; }
    });
  }
}

/* ---------- универсальный «конвейер»: источник → переменная → тело → вывод ---------- */
function pipeline(S, o) {
  const { top, gap, vals, e, cx = 470, pw = 620, pre = 'pl' } = o;
  const n = vals.length, done = e >= n, active = e >= 0 && e < n;
  const show = o.show || { src: 1, vr: 1, out: 1 };
  const yS = top, yV = top + gap, yB = top + 2 * gap, yO = top + 3 * gap;
  const ac = active ? ACT : LINE, ag = active ? 0.7 : 0;

  if (show.src) {
    panel(S, pre + '.src', cx, yS, pw, 108, done ? 'ИСТОЧНИК ПУСТ · ЦИКЛ ЗАВЕРШЁН' : (o.srcLabel || 'ИСТОЧНИК'), done ? { stroke: tint(COL.coral, 0.5), tc: lite(COL.coral, 0.4) } : {});
    arrow(S, pre + '.a1', [[cx, yS + 56], [cx, yV - 57]], { c: ac, glow: ag, a: done ? 0.4 : 1 });
  }
  if (show.vr) {
    panel(S, pre + '.var', cx, yV, 300, 110, `ПЕРЕМЕННАЯ ЦИКЛА · ${o.varName}`, active ? { stroke: tint(COL.amber, 0.55), glow: 0.25 } : {});
    arrow(S, pre + '.a2', [[cx, yV + 57], [cx, yB - 52]], { c: ac, glow: ag, a: done ? 0.4 : 1 });
  }
  panel(S, pre + '.bodyp', cx, yB, 460, 100, 'ТЕЛО ЦИКЛА', active ? { stroke: tint(COL.mint, 0.75), glow: 0.45 } : {});
  const bl = o.bodyLabel(active ? vals[e] : o.varName);
  S.put(o.bodyKey || (pre + '.body'), {
    x: cx, y: yB + 16, w: tokW(bl, 28), h: 44, rp: 12, fill: tint(COL.mint, active ? 0.34 : 0.16), stroke: tint(COL.mint, active ? 1 : 0.5),
    tc: lite(COL.mint, 0.6), label: bl, fs: 28, glow: active ? 0.9 : 0, z: 3
  });
  if (show.out) {
    panel(S, pre + '.out', cx, yO, pw, 96, 'ВЫВОД');
    arrow(S, pre + '.a3', [[cx, yB + 52], [cx, yO - 50]], { c: ac, glow: ag, a: done ? 0.4 : 1 });
  }
  if (show.src && o.loop !== false) {
    const xr = cx + pw / 2 + 44;
    arrow(S, pre + '.lp', [[cx + 230, yB], [xr, yB], [xr, yS], [cx + pw / 2 + 2, yS]], { c: LINE, a: done ? 0.4 : 1 });
    S.put(pre + '.lpl', { x: xr + 30, y: (yS + yB) / 2, w: 250, h: 26, rot: -90, r: 0.3, fill: [0, 0, 0, 0], tc: [148, 163, 184, 1], label: 'ЗА СЛЕДУЮЩИМ ЭЛЕМЕНТОМ', fs: 13, z: 1 });
  }
  if (show.src) {
    const sp = Math.min(86, pw / n), tw = Math.min(84, pw / n - 14);
    const outStep = Math.min(84, (pw - 100) / Math.max(1, n - 1));
    vals.forEach((v, i) => {
      const key = `${pre}.v${i}`;
      const base = { label: v, rp: 16, fill: tint(COL.amber, 0.22), stroke: tint(COL.amber, 0.85), tc: lite(COL.amber, 0.65) };
      if (i < e) S.put(key, { ...base, x: cx - pw / 2 + 50 + i * outStep, y: yO + 16, w: 58, h: 46, fs: 22, glow: 0.15, z: 2 });
      else if (i === e) S.put(key, { ...base, x: cx, y: yV + 18, w: 96, h: 58, fs: 32, glow: 1, z: 3, fill: tint(COL.amber, 0.38) });
      else S.put(key, { ...base, x: cx - pw / 2 + (pw / n) * (i + 0.5), y: yS + 14, w: Math.min(tw, sp), h: 56, fs: 28, z: 2 });
    });
  }
}

/* ---------- сцены ---------- */
export const LAB = { start: 1, stop: 6, step: 1 };

function rangeScene(S, o) {
  const { args, start, stop, step, err } = o;
  const vals = [];
  if (!err) {
    if (step > 0) for (let v = start; v < stop && vals.length < 60; v += step) vals.push(v);
    else for (let v = start; v > stop && vals.length < 60; v += step) vals.push(v);
  }
  const { lo, hi } = o, vset = new Set(vals);
  code(S, 'rg', [`for n in range(${args.join(', ')}):`], 0, 90, 30, { cx: 500 });
  const count = hi - lo + 1, gw = Math.min(66, 920 / count), cs = Math.min(54, gw - 8);
  const X = v => 500 + (v - (lo + hi) / 2) * gw, Y = 290;
  const fs = Math.max(11, Math.min(22, cs * 0.42));
  for (let v = lo; v <= hi; v++) {
    if (vset.has(v)) S.put('cell' + v, { x: X(v), y: Y, w: cs * 1.1, h: cs * 1.3, rp: cs * 0.28, fill: tint(COL.amber, 0.3), stroke: tint(COL.amber, 0.95), tc: lite(COL.amber, 0.7), label: String(v), fs, glow: 0.55, z: 3, bold: 1 });
    else if (!err && v === stop) S.put('cell' + v, { x: X(v), y: Y, w: cs, h: cs * 1.1, rp: cs * 0.28, fill: tint(COL.coral, 0.07), stroke: tint(COL.coral, 0.9), tc: lite(COL.coral, 0.45), label: String(v), fs, glow: 0.25, z: 2 });
    else S.put('cell' + v, { x: X(v), y: Y, w: cs * 0.88, h: cs * 0.88, rp: cs * 0.24, fill: tint(COL.slate, 0.06), stroke: tint(COL.slate, 0.22), tc: [148, 163, 184, 0.85], label: String(v), fs, z: 2 });
  }
  if (!err) {
    pill(S, 'tgStart', X(start), Y - 64, 74, 28, 'start', COL.sky, { fs: 15 });
    const near = Math.abs(X(start) - X(stop)) < 80;
    pill(S, 'tgStop', X(stop), Y - (near ? 100 : 64), 74, 28, 'stop', COL.coral, { fs: 15 });
    if (vals.length >= 2) {
      const xa = X(vals[0]), xb = X(vals[vals.length - 1]);
      arrow(S, 'dir', [[xa, Y + 56], [xb, Y + 56]], { c: tint(COL.amber, 0.7) });
      pill(S, 'dirTag', (xa + xb) / 2, Y + 90, 116, 28, `шаг ${step > 0 ? '+' : ''}${step}`, COL.amber, { fs: 15 });
    }
  }
  const m = Math.min(vals.length, 12), total = m + (vals.length > 12 ? 1 : 0);
  for (let j = 0; j < m; j++) {
    S.put('chip' + j, { x: 500 + (j - (total - 1) / 2) * 58, y: 465, w: 50, h: 46, rp: 14, fill: tint(COL.amber, 0.2), stroke: tint(COL.amber, 0.8), tc: lite(COL.amber, 0.7), label: String(vals[j]), fs: 20, z: 2 }, 'cell' + vals[j]);
  }
  if (vals.length > 12) S.put('chip12', { x: 500 + (m - (total - 1) / 2) * 58, y: 465, w: 50, h: 46, rp: 14, fill: tint(COL.slate, 0.1), stroke: tint(COL.slate, 0.4), tc: lite(COL.slate, 0.5), label: '…', fs: 20, z: 2 });
  let seq = err ? '—' : `[${vals.join(', ')}]`;
  if (seq.length > 46) seq = seq.slice(0, 44) + '…]';
  pill(S, 'seq', 500, 552, Math.min(920, Math.max(150, seq.length * 15 + 70)), 54, seq, err || !vals.length ? COL.coral : COL.mint, { fs: 24 });
  pill(S, 'status', 500, 640, 880, 68, o.status, err || !vals.length ? COL.coral : COL.slate, { fs: 19, mono: 0, rp: 22, fa: 0.08 });
}

function node(S, key, x, y, w, h, label, c, o = {}) {
  pill(S, key, x, y, w, h, label, c, { rp: o.rp ?? 12, fs: o.fs || 22, glow: o.glow || 0, mono: o.mono ?? 1, a: o.a ?? 1, fa: o.fa ?? 0.18 });
}

const CTRL = [
  { lines: ['for n in range(1, 7):', '    print(n)'], vals: [1, 2, 3, 4, 5, 6], out: [1, 2, 3, 4, 5, 6], cap: 'ОБЫЧНЫЙ РЕЖИМ' },
  { lines: ['for n in range(1, 7):', '    if n == 3:', '        continue', '    print(n)'], vals: [1, 2, 3, 4, 5, 6], skip: 3, out: [1, 2, 4, 5, 6], hl: [2], cap: 'CONTINUE' },
  { lines: ['for n in range(1, 7):', '    if n == 5:', '        break', '    print(n)'], vals: [1, 2, 3, 4, 5, 6], stop: 5, out: [1, 2, 3, 4], hl: [2], cap: 'BREAK' },
  { lines: ['for n in range(3):', '    print(n)', 'else:', '    print("Перебор завершён")'], vals: [0, 1, 2], out: [0, 1, 2], els: true, hl: [2, 3], cap: 'ELSE У ЦИКЛА' }
];

const BUGS = [
  { before: ['for n in range(1, 5):', '    print(n)'], after: ['for n in range(1, 6):', '    print(n)'], bug: ['0.6'], fix: ['0.6'],
    ob: ['1', '2', '3', '4'], oa: ['1', '2', '3', '4', '5'], vb: '✗  5 не появилась: правая граница не входит', va: '✓  range(1, 6) → 1, 2, 3, 4, 5', cap: 'ПРАВАЯ ГРАНИЦА' },
  { before: ['for n in range(5, 1):', '    print(n)'], after: ['for n in range(5, 0, -1):', '    print(n)'], bug: ['0.6'], fix: ['0.7', '0.8'],
    ob: [], oa: ['5', '4', '3', '2', '1'], vb: '✗  шаг +1 ведёт вверх от 5 — диапазон пуст', va: '✓  отрицательный шаг: 5, 4, 3, 2, 1', cap: 'НАПРАВЛЕНИЕ ШАГА' },
  { before: ['count = 0', 'while count < 3:', '    print(count)'], after: ['count = 0', 'while count < 3:', '    print(count)', '    count += 1'], bug: ['2.0', '2.1', '2.2'], fix: ['3.0', '3.1', '3.2'],
    ob: ['0', '0', '0', '0', '0', '…'], oa: ['0', '1', '2'], vb: '✗  count не меняется — условие всегда истинно', va: '✓  count += 1 приближает конец цикла', cap: 'СОСТОЯНИЕ НЕ МЕНЯЕТСЯ' },
  { before: ['for n in range(3):', '    value = n', 'print(value)'], after: ['for n in range(3):', '    value = n', '    print(value)'], bug: ['2.0', '2.1', '2.2'], fix: ['2.0', '2.1', '2.2'],
    ob: ['2'], oa: ['0', '1', '2'], vb: '✗  print вне цикла: выполнится один раз', va: '✓  отступ ставит print в тело цикла', cap: 'ОТСТУП ОПРЕДЕЛЯЕТ ТЕЛО' }
];

export const SCENES = {
  /* ---------- ВСТУПЛЕНИЕ ---------- */
  hero(S) {
    ring(S, 'r', 500, 390, 255, 12, { labels: [...'123456789'].concat(['10', '11', '12']), k: 0.11 });
    ring(S, 'q', 500, 390, 128, 6, { size: 26, k: -0.2, glow: 0.1, shift: 2 });
    pill(S, 'heroFor', 500, 390, 160, 88, 'for', COL.violet, { fs: 46, rp: 24, glow: 0.7, bold: 1, z: 3 });
    S.cap = 'ЭЛЕМЕНТЫ ПОВТОРЯЮТ ДЕЙСТВИЕ ПО КРУГУ';
  },

  warmup(S) {
    code(S, 'wm', ['value = 3', 'if value > 0:', '    print(value)'], 105, 170, 38, { lh: 76, hl: li => li === 1 });
    panel(S, 'wmState', 700, 260, 390, 150, 'СОСТОЯНИЕ ПЕРЕМЕННОЙ', { stroke: tint(COL.sky, 0.5), tc: lite(COL.sky, 0.5) });
    pill(S, 'wmVal', 700, 285, 170, 64, 'value = 3', COL.sky, { fs: 27, glow: 0.35 });
    pill(S, 'wmCond', 700, 500, 390, 74, '3 > 0  ·  True', COL.mint, { fs: 28, glow: 0.55 });
    arrow(S, 'wmArrow', [[700, 350], [700, 450]], { c: tint(COL.mint, 0.8), glow: 0.3 });
    S.cap = 'ПЕРЕМЕННАЯ · УСЛОВИЕ · ПОСЛЕДОВАТЕЛЬНОСТЬ';
  },

  /* ---------- 01 · ЗАЧЕМ ЦИКЛЫ ---------- */
  naive(S) {
    code(S, 'nv', ['print(1)', 'print(2)', 'print(3)', '⋮', 'print(100)'], 110, 150, 36, { lh: 92 });
    seg(S, 'brk', 470, 128, 470, 548, { th: 5, c: tint(COL.coral, 0.85) });
    seg(S, 'brk1', 470, 128, 448, 128, { th: 5, c: tint(COL.coral, 0.85) });
    seg(S, 'brk2', 470, 548, 448, 548, { th: 5, c: tint(COL.coral, 0.85) });
    pill(S, 'nvTag', 730, 338, 330, 160, '100 повторов\nодно и то же\nдействие', COL.coral, { fs: 27, mono: 0, rp: 26 });
    S.cap = 'БЕЗ ЦИКЛА · 100 КОМАНД';
  },
  loopcode(S) {
    code(S, 'lc', ['for number in range(1, 101):', '    print(number)'], 100, 290, 36, { lh: 90, keys: { '1.0': 'nv.0.0', '1.1': 'nv.0.1', '1.2': 'nv.0.2' } });
    pill(S, 'lcTag', 500, 500, 480, 112, '2 строки\nвместо 100 отдельных команд', COL.mint, { fs: 26, mono: 0, rp: 26 });
    S.cap = 'С ЦИКЛОМ · 2 СТРОКИ';
  },
  defn(S) {
    code(S, 'lc', ['for number in range(1, 101):'], 70, 78, 26, {});
    S.put('lc.1.0', { x: 500, y: 410, w: 250, h: 86, rp: 22, fill: tint(COL.mint, 0.22), stroke: tint(COL.mint, 1), tc: lite(COL.mint, 0.65), label: 'print(number)', fs: 32, glow: 0.8, z: 3 });
    ring(S, 'it', 500, 410, 220, 8, { labels: [...'12345678'], size: 54, k: -0.14, fs: 22 });
    pill(S, 'dfTag', 500, 690, 600, 60, 'один проход тела = одна итерация', COL.amber, { fs: 22, mono: 0 });
    S.cap = 'ИТЕРАЦИЯ — ОДИН ПРОХОД ТЕЛА';
  },

  /* ---------- 02 · МОДЕЛЬ ---------- */
  model(S, i) {
    const vals = ['10', '20', '30', '40'];
    const e = i <= 1 ? -1 : i - 2;
    pipeline(S, {
      top: 120, gap: 180, cx: 470, pw: 620, vals, e, varName: 'value', bodyLabel: v => `print(${v})`, bodyKey: 'lc.1.0',
      srcLabel: 'ИСТОЧНИК · ПОСЛЕДОВАТЕЛЬНОСТЬ', show: { src: i >= 1, vr: i >= 1, out: i >= 2 }
    });
    S.cap = ['ТЕЛО ЦИКЛА', 'ИСТОЧНИК ЗНАЧЕНИЙ', 'ИТЕРАЦИЯ 1', 'ИТЕРАЦИЯ 2', 'ИТЕРАЦИЯ 3', 'ИТЕРАЦИЯ 4', 'ИСТОЧНИК ПУСТ'][i];
    if (i >= 2 && i <= 5) S.text = `<b>Итерация ${i - 1}.</b> value = ${vals[i - 2]} → выполняется <code>print(${vals[i - 2]})</code>. Затем — следующий элемент.`;
  },

  /* ---------- 03 · FOR ---------- */
  forhead(S, i) {
    const hl = (li, ti) => (i === 1 && li === 0 && ti === 0) || (i === 2 && li === 0 && ti === 1) ||
      (i === 3 && li === 0 && (ti === 2 || ti === 3)) || (i === 4 && ((li === 0 && ti === 4) || li === 1));
    const L = code(S, 'fh', ['for name in names:', '    print(name)'], 90, 190, 42, { lh: 86, hl: i ? hl : null, dimNon: true });
    const T = ['цикл for: заголовок и тело', 'for — начало конструкции перебора', 'name — переменная цикла:\nна каждой итерации получает новый элемент',
      'in names — источник элементов:\nсписок, строка, кортеж, range…', '«:» завершает заголовок,\nа блок с отступом образует тело цикла'];
    const cc = [COL.slate, COL.violet, COL.sky, COL.amber, COL.mint][i];
    pill(S, 'fhCall', 500, 450, 700, 120, T[i], cc, { fs: 26, mono: 0, rp: 26 });
    if (i) {
      const p = i === 3 ? { x: (L.pos['0.2'].x + L.pos['0.3'].x) / 2, y: 190 } : i === 4 ? L.pos['0.4'] : L.pos['0.' + (i - 1)];
      seg(S, 'fhLn', p.x, p.y + 36, Math.max(190, Math.min(810, p.x)), 388, { c: tint(cc, 0.8), th: 3, glow: 0.4 });
    } else seg(S, 'fhLn', 500, 330, 500, 388, { a: 0 });
    panel(S, 'fhTray', 500, 650, 720, 110, 'names', i === 3 ? { stroke: tint(COL.amber, 0.7), glow: 0.35 } : {});
    ['Ada', 'Linus', 'Grace'].forEach((nm, j) => {
      const lifted = i === 2 && j === 0;
      pill(S, 'nm' + j, lifted ? L.pos['0.1'].x : 300 + j * 200, lifted ? 118 : 668, lifted ? 100 : 130, 50, '"' + nm + '"', COL.pink, { fs: 24, rp: 14, glow: lifted ? 0.9 : 0, z: 3 });
    });
    S.cap = ['ЗАГОЛОВОК И ТЕЛО', 'FOR', 'ПЕРЕМЕННАЯ ЦИКЛА', 'ИСТОЧНИК ЭЛЕМЕНТОВ', 'ДВОЕТОЧИЕ И ОТСТУП'][i];
  },

  letters(S, i) {
    code(S, 'lt', ['for letter in "код":', '    print(letter)'], 110, 70, 30, { lh: 54 });
    pipeline(S, { top: 250, gap: 138, cx: 470, pw: 480, vals: ['к', 'о', 'д'], e: i - 1, varName: 'letter', bodyLabel: v => `print(${v})`, srcLabel: 'СТРОКА "код"' });
    S.cap = ['СТРОКА — ПОСЛЕДОВАТЕЛЬНОСТЬ СИМВОЛОВ', 'ШАГ 1 · «к»', 'ШАГ 2 · «о»', 'ШАГ 3 · «д»', 'СТРОКА ПЕРЕБРАНА'][i];
    if (i >= 1 && i <= 3) S.text = `<b>Шаг ${i}.</b> <code>letter = "${'код'[i - 1]}"</code> — тело получает символ и выводит его.`;
    if (i === 4) S.text = '<b>Готово.</b> Символы закончились — перебор строки завершён.';
  },

  enumerate(S, i) {
    code(S, 'en', ['for index, color in enumerate(colors):'], 0, 90, 26, { cx: 500 });
    panel(S, 'enPan', 500, 420, 600, 170, 'colors = ["red", "blue"]');
    const items = [{ n: 'red', x: 380, idx: 0 }, { n: 'blue', x: 640, idx: 1 }];
    items.forEach(it => {
      pill(S, 'enI' + it.idx, i ? it.x + 52 : it.x, 440, 120, 56, '"' + it.n + '"', COL.pink, { fs: 24, rp: 14, z: 3 });
      if (i) pill(S, 'enX' + it.idx, it.x - 52, 440, 56, 56, String(it.idx), COL.amber, { fs: 26, rp: 14, glow: 0.6, z: 3, from: 'enI' + it.idx });
    });
    if (i) items.forEach(it => pill(S, 'enO' + it.idx, 500 + (it.idx ? 170 : -170), 640, 260, 62, `${it.idx}  ${it.n}`, COL.mint, { fs: 28, rp: 16, from: 'enI' + it.idx }));
    S.cap = i ? 'ЭЛЕМЕНТ ДЕЛИТСЯ НА ИНДЕКС И ЗНАЧЕНИЕ' : 'СПИСОК ЭЛЕМЕНТОВ';
  },

  zip(S, i) {
    code(S, 'zp', ['for name, role in zip(names, roles):'], 0, 90, 26, { cx: 500 });
    const nx = i ? [300, 640] : [250, 450], rx = i ? [300, 640] : [350, 690];
    pill(S, 'zpL1', 120, 290, 110, 30, 'names', COL.slate, { fs: 15, a: 0.9 });
    pill(S, 'zpL2', 120, i ? 470 : 480, 110, 30, 'roles', COL.slate, { fs: 15, a: 0.9 });
    ['Ada', 'Linus'].forEach((n, j) => pill(S, 'zn' + j, nx[j], i ? 310 : 290, 120, 56, '"' + n + '"', COL.pink, { fs: 24, rp: 14, z: 3 }));
    ['programmer', 'engineer'].forEach((n, j) => pill(S, 'zr' + j, rx[j], i ? 480 : 480, 210, 56, '"' + n + '"', COL.sky, { fs: 22, rp: 14, z: 3 }));
    [0, 1].forEach(j => {
      panel(S, 'zpP' + j, nx[j], 395, 250, 300, `пара ${j + 1}`, { a: i ? 1 : 0, stroke: tint(COL.mint, 0.4) });
      seg(S, 'zpS' + j, nx[j], 340, nx[j], 452, { c: tint(COL.mint, 0.9), glow: 0.5, a: i ? 1 : 0 });
    });
    pill(S, 'zpT', 500, 650, 760, 62, 'перебор заканчивается, когда кончается самая короткая последовательность', COL.amber, { fs: 17, mono: 0, a: i ? 1 : 0.0001 });
    S.cap = i ? 'ЭЛЕМЕНТЫ ВСТАЮТ В ПАРЫ ПО ПОЗИЦИЯМ' : 'ДВЕ ПОСЛЕДОВАТЕЛЬНОСТИ';
  },

  /* ---------- 04 · RANGE ---------- */
  rangeparams(S) {
    const L = code(S, 'rp', ['range(start, stop, step)'], 78, 130, 42, { recolor: { '0.3': COL.coral, '0.5': COL.amber } });
    const cards = [
      { id: '0.1', x: 185, c: COL.sky, t: 'start\n\nс какого числа начать\nпо умолчанию 0' },
      { id: '0.3', x: 500, c: COL.coral, t: 'stop\n\nдо какого числа идти\nне включая его' },
      { id: '0.5', x: 815, c: COL.amber, t: 'step\n\nна сколько менять значение\nпо умолчанию 1' }
    ];
    cards.forEach((c, j) => {
      panel(S, 'rpC' + j, c.x, 440, 290, 220, c.t, { center: true, fs: 19, mono: 0, stroke: tint(c.c, 0.6), fill: tint(c.c, 0.07), tc: lite(c.c, 0.65), glow: 0.15 });
      seg(S, 'rpS' + j, L.pos[c.id].x, 130 + 38, c.x, 330, { c: tint(c.c, 0.7), glow: 0.3 });
    });
    S.cap = 'ТРИ ПАРАМЕТРА RANGE()';
  },

  rangeex(S, i) {
    const D = [
      { args: ['5'], start: 0, stop: 5, step: 1, st: '5 значений · start = 0 по умолчанию' },
      { args: ['2', '6'], start: 2, stop: 6, step: 1, st: '4 значения · stop = 6 не включается' },
      { args: ['10', '0', '-2'], start: 10, stop: 0, step: -2, st: '5 значений · отрицательный шаг идёт вниз' }
    ][i];
    rangeScene(S, { ...D, lo: 0, hi: 10, status: D.st });
    S.cap = `RANGE(${D.args.join(', ')})`;
  },

  rangelab(S) {
    const { start, stop, step } = LAB;
    const bad = [start, stop, step].some(v => !Number.isInteger(v));
    const oor = !bad && (start < -10 || start > 20 || stop < -10 || stop > 20 || Math.abs(step) > 20);
    const err = bad || oor || step === 0;
    let status, a = start, b = stop;
    if (bad) { status = 'ПУСТОЕ ПОЛЕ — нужны целые числа в start, stop и step'; a = 0; b = 10; }
    else if (oor) { status = 'ВНЕ ДИАПАЗОНА ДЕМО: start, stop от −10 до 20, step от −20 до 20'; a = 0; b = 10; }
    else if (step === 0) status = 'ValueError: step не может быть равен 0';
    const lo = Math.min(a, b) - 1, hi = Math.max(a, b) + 1;
    const mid = (lo + hi) / 2, half = Math.max(5, (hi - lo) / 2);
    const args = bad || oor ? ['…'] : (step === 1 ? [String(start), String(stop)] : [String(start), String(stop), String(step)]);
    if (!err) {
      const vals = [];
      if (step > 0) for (let v = start; v < stop && vals.length < 80; v += step) vals.push(v);
      else for (let v = start; v > stop && vals.length < 80; v += step) vals.push(v);
      status = vals.length ? `${vals.length} ${vals.length === 1 ? 'итерация' : vals.length < 5 ? 'итерации' : 'итераций'} · stop = ${stop} не входит` : 'пустой range: тело цикла не выполнится ни разу';
    }
    rangeScene(S, { args, start: bad || oor ? 0 : start, stop: bad || oor ? 10 : stop, step: bad || oor ? 1 : step, lo: Math.round(mid - half), hi: Math.round(mid + half), err, status });
    S.cap = 'ЛАБОРАТОРИЯ RANGE()';
  },

  /* ---------- 05 · ТРАССИРОВКА ---------- */
  trace(S, i) {
    const e = i - 1, run = e >= 0 && e < 5;
    code(S, 'tr', ['for number in range(1, 6):', '    print(number)'], 110, 70, 30, { lh: 54, hl: li => (li === 0 && !run) || (li === 1 && run), dimNon: true });
    pipeline(S, { top: 245, gap: 140, cx: 470, pw: 660, vals: ['1', '2', '3', '4', '5'], e, varName: 'number', bodyLabel: v => `print(${v})`, srcLabel: 'range(1, 6)' });
    S.cap = i === 0 ? 'ГОТОВО К ЗАПУСКУ' : i === 6 ? 'ЦИКЛ ЗАВЕРШЁН' : `ИТЕРАЦИЯ ${i} / 5`;
    if (run) S.text = `<b>Итерация ${i} / 5.</b> <code>number = ${i}</code>, выполняется <code>print(${i})</code>. Дальше — следующее значение.`;
    if (i === 6) S.text = '<b>Конец.</b> <code>range(1, 6)</code> больше не выдаёт элементов — Python идёт дальше по программе.';
  },

  /* ---------- 06 · WHILE ---------- */
  while(S, i) {
    const c = [0, 0, 25, 50, 75, 100, 100][i];
    const body = i >= 2 && i <= 5, chk = i === 1 || i === 6;
    code(S, 'wh', ['battery = 0', 'while battery < 100:', '    battery += 25', '    print(battery)'], 60, 62, 27, {
      lh: 42, dimNon: true, hl: li => i === 0 ? li === 0 : chk ? li === 1 : li >= 2
    });
    panel(S, 'whBat', 500, 420, 860, 132, `ЗАРЯД · battery = ${c}`, body ? { stroke: tint(COL.mint, 0.5), glow: 0.2 } : {});
    for (let j = 0; j < 4; j++) {
      const full = (j + 1) * 25 <= c, fresh = body && (j + 1) * 25 === c;
      S.put('whC' + j, {
        x: 500 + (j - 1.5) * 205, y: 436, w: 190, h: 74, rp: 14, label: String((j + 1) * 25), fs: 24,
        fill: full ? tint(COL.mint, 0.42) : tint(COL.slate, 0.05), stroke: full ? tint(COL.mint, 0.95) : tint(COL.slate, 0.22),
        tc: full ? lite(COL.mint, 0.75) : [148, 163, 184, 0.7], glow: fresh ? 1 : full ? 0.25 : 0, z: 2, bold: full ? 1 : 0
      });
    }
    const dc = i === 6 ? COL.coral : chk ? COL.mint : COL.slate;
    S.put('whD', {
      x: 185, y: 625, w: 100, h: 100, rot: 45, rp: 14, fill: tint(dc, chk ? 0.28 : 0.08), stroke: tint(dc, chk ? 1 : 0.4),
      tc: lite(dc, 0.7), label: i === 0 ? 'battery\n< 100 ?' : `${c} < 100\n${c < 100 ? 'True' : 'False'}`, fs: 17, lrot: -45, glow: chk ? 0.9 : 0, z: 3
    });
    const st = ['Нажми «вперёд»: Python сначала проверит условие.', 'Условие истинно: 0 меньше 100 — выполняем тело.',
      'battery += 25 → 25. Снова проверка: 25 < 100.', 'battery стала 50. Условие всё ещё истинно.', 'battery стала 75. До границы остался один шаг.',
      'battery стала 100. Теперь проверим условие ещё раз.', 'Условие ложно: 100 не меньше 100.\nТело больше не выполняется.'][i];
    pill(S, 'whS', 620, 625, 560, 92, st, chk ? dc : COL.slate, { fs: 20, mono: 0, rp: 20, fa: 0.08 });
    S.cap = ['ПЕРЕД ЗАПУСКОМ', 'ПРОВЕРКА УСЛОВИЯ', 'БАТАРЕЯ 25%', 'БАТАРЕЯ 50%', 'БАТАРЕЯ 75%', 'БАТАРЕЯ 100%', 'УСЛОВИЕ ЛОЖНО · ВЫХОД'][i];
    if (i === 1) S.text = '<b>Проверка.</b> <code>0 &lt; 100</code> — истина. Ромб загорелся зелёным: заходим в тело.';
    if (i === 2) S.text = '<b>Тело.</b> <code>battery += 25</code> — значение растёт и приближается к границе.';
    if (i === 3) S.text = '<b>Проверка → тело.</b> 25 &lt; 100 истинно, battery = 50.';
    if (i === 4) S.text = '<b>Проверка → тело.</b> 50 &lt; 100 истинно, battery = 75.';
    if (i === 5) S.text = '<b>Проверка → тело.</b> 75 &lt; 100 истинно, battery = 100.';
    if (i === 6) S.text = '<b>Выход.</b> <code>100 &lt; 100</code> — ложь. Цикл завершён.';
  },

  whilestate(S) {
    panel(S, 'wsP1', 500, 205, 900, 270, 'С ИЗМЕНЕНИЕМ · battery += 25', { stroke: tint(COL.mint, 0.4), tc: lite(COL.mint, 0.4) });
    panel(S, 'wsP2', 500, 555, 900, 270, 'БЕЗ ИЗМЕНЕНИЯ · battery остаётся 0', { stroke: tint(COL.coral, 0.4), tc: lite(COL.coral, 0.4) });
    for (let j = 0; j < 5; j++) {
      const x = 190 + j * 155, h1 = 44 + j * 34;
      S.put('ws1' + j, { x, y: 330 - h1 / 2, w: 96, h: h1, rp: 12, fill: tint(COL.mint, 0.25 + j * 0.06), stroke: tint(COL.mint, 0.9), tc: lite(COL.mint, 0.75), label: String(j * 25), fs: 24, glow: j === 4 ? 0.8 : 0.1 });
      S.put('ws2' + j, { x, y: 680 - 22, w: 96, h: 44, rp: 12, fill: tint(COL.coral, 0.2), stroke: tint(COL.coral, 0.8), tc: lite(COL.coral, 0.7), label: j === 4 ? '…' : '0', fs: 24 });
    }
    S.cap = 'ЗНАЧЕНИЕ ПРИБЛИЖАЕТСЯ К ГРАНИЦЕ — ИЛИ НЕТ';
  },

  /* ---------- 07 · УПРАВЛЕНИЕ ---------- */
  control(S, i) {
    const M = CTRL[i], n = M.vals.length;
    code(S, 'cc', M.lines, 60, 58, 26, { lh: 40, hl: M.hl ? ((li) => M.hl.includes(li)) : null, dimNon: true });
    const X = j => n === 6 ? 130 + j * 148 : 280 + j * 220, Y = 340;
    M.vals.forEach((v, j) => {
      const skip = M.skip === v, stop = M.stop === v, after = M.stop && v > M.stop;
      const c = skip || stop ? COL.coral : COL.amber;
      S.put('n' + v, { x: X(j), y: Y, w: 68, h: 68, rp: 18, label: String(v), fs: 28, fill: tint(c, skip || stop ? 0.3 : 0.2), stroke: tint(c, 0.9), tc: lite(c, 0.7), glow: skip || stop ? 0.8 : 0.1, a: after ? 0.28 : 1, z: 3 });
    });
    if (M.stop) S.put('ccBar', { x: X(M.vals.indexOf(M.stop)) + 74, y: Y, w: 8, h: 100, rp: 4, fill: tint(COL.coral, 0.95), stroke: tint(COL.coral, 0), glow: 0.8, z: 3 });
    if (M.skip) pill(S, 'ccTag', X(M.vals.indexOf(M.skip)), Y - 64, 120, 30, 'continue', COL.coral, { fs: 15 });
    else if (M.stop) pill(S, 'ccTag', X(M.vals.indexOf(M.stop)), Y - 64, 100, 30, 'break', COL.coral, { fs: 15 });
    else if (M.els) pill(S, 'ccTag', 500, Y - 64, 330, 30, 'цикл завершился без break', COL.mint, { fs: 15 });
    panel(S, 'ccCon', 500, 555, 900, 118, 'ВЫВОД В КОНСОЛИ');
    const outs = M.out.map(String), extra = M.els ? 1 : 0, tot = outs.length + extra;
    const step = Math.min(84, 800 / Math.max(1, tot + 1));
    outs.forEach((o, j) => {
      S.put('o' + o, { x: 130 + j * step, y: 568, w: 58, h: 50, rp: 14, label: o, fs: 24, fill: tint(COL.amber, 0.2), stroke: tint(COL.amber, 0.8), tc: lite(COL.amber, 0.7), z: 2 }, 'n' + o);
    });
    if (M.els) pill(S, 'oElse', 130 + outs.length * step + 120, 568, 250, 50, 'Перебор завершён', COL.mint, { fs: 19, mono: 0, glow: 0.5, rp: 14 });
    pill(S, 'ccRes', 500, 685, 760, 54, M.els ? 'else выполнился: break не сработал' : 'результат: ' + outs.join('  '), M.skip || M.stop ? COL.coral : COL.mint, { fs: 21, mono: 0, fa: 0.1 });
    S.cap = M.cap;
  },

  /* ---------- 08 · ВЛОЖЕННЫЕ ЦИКЛЫ ---------- */
  nested(S, i) {
    const k = i - 1, done = i === 13;
    const r = done ? 3 : Math.floor(Math.max(0, k) / 4) + 1, c = done ? 4 : Math.max(0, k) % 4 + 1;
    code(S, 'ns', ['for row in range(1, 4):', '    for col in range(1, 5):', '        print(row, col)'], 50, 62, 24, {
      lh: 38, dimNon: true, hl: li => done ? false : k < 0 ? li === 0 : (li === 1 || li === 2 || (li === 0 && c === 1))
    });
    for (let q = 0; q < 12; q++) {
      const rr = Math.floor(q / 4) + 1, cc2 = q % 4 + 1, cur = q === k, vis = q < k || done;
      S.put('ns' + q, {
        x: 340 + (cc2 - 1) * 150, y: 300 + (rr - 1) * 105, w: cur ? 140 : 126, h: cur ? 92 : 82, rp: 16, label: `(${rr}, ${cc2})`, fs: cur ? 25 : 22,
        fill: cur ? tint(COL.amber, 0.42) : vis ? tint(COL.mint, 0.2) : tint(COL.slate, 0.05), stroke: cur ? tint(COL.amber, 1) : vis ? tint(COL.mint, 0.7) : tint(COL.slate, 0.2),
        tc: cur ? lite(COL.amber, 0.8) : vis ? lite(COL.mint, 0.6) : [148, 163, 184, 0.75], glow: cur ? 1 : 0, z: cur ? 3 : 2
      });
    }
    for (let q = 1; q <= 3; q++) pill(S, 'nsR' + q, 190, 300 + (q - 1) * 105, 104, 40, 'row ' + q, COL.sky, { fs: 17, glow: !done && k >= 0 && q === r ? 0.9 : 0, fa: !done && k >= 0 && q === r ? 0.4 : 0.1, sa: !done && k >= 0 && q === r ? 1 : 0.3 });
    for (let q = 1; q <= 4; q++) pill(S, 'nsC' + q, 340 + (q - 1) * 150, 225, 104, 36, 'col ' + q, COL.violet, { fs: 17, glow: !done && k >= 0 && q === c ? 0.9 : 0, fa: !done && k >= 0 && q === c ? 0.4 : 0.1, sa: !done && k >= 0 && q === c ? 1 : 0.3 });
    pill(S, 'nsPr', 250, 668, 220, 56, done ? 'row завершён' : k < 0 ? 'row = ?' : `row = ${r}`, COL.sky, { fs: 22 });
    pill(S, 'nsPc', 500, 668, 220, 56, done ? 'col завершён' : k < 0 ? 'col = ?' : `col = ${c}`, COL.violet, { fs: 22 });
    pill(S, 'nsPo', 770, 668, 250, 56, done ? '12 пар' : k < 0 ? 'вывод: —' : `вывод (${r}, ${c})`, COL.amber, { fs: 22, glow: k >= 0 && !done ? 0.5 : 0 });
    S.cap = done ? 'ВСЕ 12 ПАР ОБРАБОТАНЫ' : k < 0 ? 'ТАБЛИЦА КООРДИНАТ' : `ПАРА ${k + 1} / 12`;
    if (k >= 0 && !done) S.text = c === 1
      ? `<b>(${r}, ${c})</b> Внешний цикл выбрал <code>row = ${r}</code>, внутренний начался заново с <code>col = 1</code>.`
      : `<b>(${r}, ${c})</b> Внутри <code>row = ${r}</code> внутренний цикл перешёл к <code>col = ${c}</code>.`;
    if (done) S.text = '<b>Итог.</b> 3 строки × 4 столбца = 12 выполнений тела внутреннего цикла.';
  },

  /* ---------- 09 · ОШИБКИ ---------- */
  bug(S, i) {
    const B = BUGS[i >> 1], after = i & 1;
    const lines = after ? B.after : B.before, set = new Set(after ? B.fix : B.bug);
    const c = after ? COL.mint : COL.coral;
    code(S, 'bg', lines, 90, 100, 34, { lh: 62, hl: (li, ti) => set.has(`${li}.${ti}`) });
    panel(S, 'bgOut', 500, 475, 880, 150, after ? 'ВЫВОД · ПОСЛЕ ИСПРАВЛЕНИЯ' : 'ВЫВОД · ЧТО ПОЛУЧИЛОСЬ', { stroke: tint(c, 0.4), tc: lite(c, 0.4) });
    const outs = after ? B.oa : B.ob;
    if (!outs.length) pill(S, 'bo0', 500, 500, 380, 58, 'ничего не выведено · []', COL.coral, { fs: 21, mono: 0, fa: 0.08 });
    outs.forEach((o, j) => pill(S, 'bo' + j, 500 + (j - (outs.length - 1) / 2) * 96, 500, 72, 62, o, o === '…' ? COL.slate : c, { fs: 28, rp: 16, glow: after ? 0.35 : 0.1 }));
    pill(S, 'bgV', 500, 650, 800, 72, after ? B.va : B.vb, c, { fs: 23, mono: 0, rp: 22, fa: 0.1 });
    S.cap = B.cap + (after ? ' · ИСПРАВЛЕНО' : ' · ОШИБКА');
  },

  /* ---------- 10 · ИТОГ ---------- */
  synth(S, i) {
    const tags = ['КОД', 'БЛОК-СХЕМА', 'ТРАССИРОВКА'];
    tags.forEach((t, j) => pill(S, 'syT' + j, 200 + j * 300, 52, 240, 44, t, [COL.violet, COL.sky, COL.amber][j], { fs: 19, glow: i === j ? 0.9 : 0, fa: i === j ? 0.4 : 0.08, sa: i === j ? 1 : 0.3 }));
    if (i === 0) code(S, 'sy', ['for n in range(1, 4):', '    print(n)'], 120, 330, 44, { lh: 92 });
    else code(S, 'sy', ['for n in range(1, 4):', '    print(n)'], 50, 128, 22, { lh: 34 });
    if (i >= 1) {
      const fx = i === 1 ? 420 : 240;
      node(S, 'fcS', fx, 235, 170, 46, 'начало', COL.slate, { rp: 23, fs: 20 });
      node(S, 'fcI', fx, 335, 230, 62, 'n = 1, 2, 3', COL.sky, { fs: 22 });
      node(S, 'fcB', fx, 445, 230, 62, 'print(n)', COL.mint, { fs: 22 });
      node(S, 'fcE', fx, 575, 170, 46, 'конец', COL.slate, { rp: 23, fs: 20 });
      arrow(S, 'fa1', [[fx, 258], [fx, 304]], { c: LINE });
      arrow(S, 'fa2', [[fx, 366], [fx, 414]], { c: ACT, glow: 0.4 });
      arrow(S, 'fa3', [[fx + 115, 445], [fx + 180, 445], [fx + 180, 335], [fx + 117, 335]], { c: ACT, glow: 0.4 });
      arrow(S, 'fa4', [[fx - 115, 335], [fx - 180, 335], [fx - 180, 575], [fx - 87, 575]], { c: tint(COL.coral, 0.7) });
      pill(S, 'fcY', fx + 34, 392, 54, 26, 'да', COL.mint, { fs: 14 });
      pill(S, 'fcN', fx - 150, 450, 54, 26, 'нет', COL.coral, { fs: 14 });
    }
    if (i >= 2) {
      const cols = [560, 720, 880], head = ['Итерация', 'n', 'Вывод'];
      head.forEach((h, j) => S.put('tbH' + j, { x: cols[j], y: 245, w: 148, h: 52, rp: 12, fill: tint(COL.amber, 0.2), stroke: tint(COL.amber, 0.7), tc: lite(COL.amber, 0.7), label: h, fs: 19, bold: 1, mono: 0 }));
      for (let r = 1; r <= 3; r++) for (let j = 0; j < 3; j++) {
        S.put(`tb${r}${j}`, { x: cols[j], y: 245 + r * 68, w: 148, h: 52, rp: 12, fill: tint(j === 2 ? COL.mint : COL.slate, j === 2 ? 0.2 : 0.07), stroke: tint(j === 2 ? COL.mint : COL.slate, j === 2 ? 0.7 : 0.25), tc: j === 2 ? lite(COL.mint, 0.7) : [203, 213, 225, 1], label: String(r), fs: 23 });
      }
    }
    S.cap = ['ОДИН АЛГОРИТМ · КОД', 'ОДИН АЛГОРИТМ · БЛОК-СХЕМА', 'ОДИН АЛГОРИТМ · ТРАССИРОВКА'][i];
  },

  practice(S, i) {
    const vals = ['2', '4', '6', '8', '10'];
    code(S, 'pr', ['total = 0', 'for number in range(2, 11, 2):', '    total += number', 'print(total)'], 54, 64, 27, { lh: 52, dimNon: i === 0, hl: i === 1 ? (li => li === 1) : i === 2 ? (li => li === 2 || li === 3) : null });
    const sum = [0, 2, 6, 12, 20, 30];
    panel(S, 'prSource', 690, 205, 500, 104, 'ИСТОЧНИК · ЧЁТНЫЕ ЧИСЛА', { stroke: tint(COL.amber, 0.5), tc: lite(COL.amber, 0.5) });
    vals.forEach((v, j) => {
      const active = i === 2 && j === 4;
      const state = { x: 490 + j * 100, y: 220, w: 76, h: 52, rp: 16, label: v, fs: 25,
        fill: tint(COL.amber, 0.3), stroke: tint(COL.amber, 0.9), tc: lite(COL.amber, 0.65), glow: active ? 0.9 : 0.15, z: 3 };
      if (i === 2) S.put('prV' + j, state, undefined, 'prAccumulator');
      else S.put('prV' + j, state, 'prSource');
    });
    panel(S, 'prAccumulator', 690, 420, 500, 180, 'НАКОПИТЕЛЬ · total', { stroke: tint(COL.mint, 0.55), tc: lite(COL.mint, 0.5) });
    pill(S, 'prSum', 690, 430, 190, 58, i === 0 ? '?' : String(sum[i === 1 ? 1 : i === 2 ? 5 : 0]), COL.mint, { fs: 30, glow: i === 2 ? 0.9 : 0.25, bold: 1 });
    arrow(S, 'prFlow', [[690, 262], [690, 345]], { c: tint(COL.amber, 0.8), glow: 0.25 });
    pill(S, 'prNote', 690, 630, 700, 70, i === 0 ? 'СНАЧАЛА ПРЕДСКАЖИ · ПОТОМ ПРОВЕРЬ' : i === 1 ? 'ПОДСКАЗКА · НАЧАЛО + ШАГ + НАКОПЛЕНИЕ' : 'ИТОГ · 2 + 4 + 6 + 8 + 10 = 30', i === 2 ? COL.mint : COL.sky, { fs: 20, mono: 0, rp: 22, glow: i === 2 ? 0.55 : 0.1 });
    S.cap = ['САМОСТОЯТЕЛЬНАЯ ЗАДАЧА', 'РАЗБИРАЕМ НА ТРИ РЕШЕНИЯ', 'ПРОВЕРЯЕМ НАКОПЛЕНИЕ'][i];
  },

  finale(S) {
    ring(S, 'fr', 500, 380, 240, 12, { labels: ['↻', '', '', '', '', '', '', '', '', '', '', ''], k: 0.1, glow: 0.5 });
    ring(S, 'fq', 500, 380, 135, 6, { size: 28, k: -0.18, glow: 0.2, shift: 3 });
    pill(S, 'frC', 500, 380, 230, 104, 'ТЕОРИЯ\nЗАВЕРШЕНА', COL.violet, { fs: 24, rp: 28, glow: 0.8, bold: 1, z: 3 });
    S.cap = 'ТЕ ЖЕ ЭЛЕМЕНТЫ, ЧТО И В НАЧАЛЕ';
  }
};

/* =====================================================================
   НОВЫЕ СЦЕНЫ (из версии v2.0)
   ===================================================================== */
SCENES.rangeobj = function (S) {
  code(S, 'ro', ['r = range(5)'], 0, 92, 36, { cx: 500 });
  panel(S, 'roP', 500, 280, 760, 150, 'ОБЪЕКТ RANGE — ХРАНИТ ПРАВИЛО, А НЕ ЧИСЛА', { stroke: tint(COL.sky, 0.5), tc: lite(COL.sky, 0.5), glow: 0.15 });
  pill(S, 'roR', 500, 300, 560, 62, 'start = 0 · stop = 5 · step = 1', COL.sky, { fs: 24 });
  arrow(S, 'roA', [[500, 372], [500, 462]], { c: tint(COL.amber, 0.8), glow: 0.4 });
  pill(S, 'roL', 640, 417, 230, 36, 'list(range(5))', COL.amber, { fs: 17 });
  panel(S, 'roP2', 500, 545, 780, 140, 'СПИСОК — ВСЕ ЗНАЧЕНИЯ СРАЗУ', { stroke: tint(COL.amber, 0.5), tc: lite(COL.amber, 0.5) });
  for (let j = 0; j < 5; j++) {
    S.put('chip' + j, { x: 500 + (j - 2) * 136, y: 568, w: 104, h: 64, rp: 18, fill: tint(COL.amber, 0.24), stroke: tint(COL.amber, 0.9), tc: lite(COL.amber, 0.7), label: String(j), fs: 28, glow: 0.3, z: 3, bold: 1 }, 'cell' + j);
  }
  pill(S, 'status', 500, 685, 860, 62, 'range() — не список · аргументы — только целые числа', COL.slate, { fs: 19, mono: 0, rp: 22, fa: 0.08 });
  S.cap = 'RANGE — ЭТО НЕ СПИСОК';
};

SCENES.insight = function (S) {
  code(S, 'in', ['for row in range(1, 4):', '    for col in range(1, 5):'], 90, 70, 26, { lh: 40 });
  for (let q = 0; q < 12; q++) {
    const rr = Math.floor(q / 4) + 1, cc = q % 4 + 1;
    S.put('ns' + q, {
      x: 300 + (cc - 1) * 135, y: 250 + (rr - 1) * 92, w: 118, h: 74, rp: 16, label: `(${rr}, ${cc})`, fs: 22,
      fill: tint(COL.mint, 0.22), stroke: tint(COL.mint, 0.8), tc: lite(COL.mint, 0.65), glow: 0.35, z: 2
    });
  }
  for (let q = 1; q <= 3; q++) pill(S, 'nsR' + q, 150, 250 + (q - 1) * 92, 104, 40, 'row ' + q, COL.sky, { fs: 17, fa: 0.2, sa: 0.7 });
  for (let q = 1; q <= 4; q++) pill(S, 'nsC' + q, 300 + (q - 1) * 135, 175, 104, 36, 'col ' + q, COL.violet, { fs: 17, fa: 0.2, sa: 0.7 });
  pill(S, 'nsPr', 200, 520, 250, 62, '3 строки', COL.sky, { fs: 26 });
  pill(S, 'nsPc', 500, 520, 290, 62, '× 4 столбца', COL.violet, { fs: 26 });
  pill(S, 'nsPo', 800, 520, 250, 62, '= 12 раз', COL.amber, { fs: 28, glow: 0.7, bold: 1 });
  pill(S, 'inEq', 500, 640, 800, 84, '3 × 4 = 12 выполнений тела', COL.mint, { fs: 31, mono: 0, rp: 26, glow: 0.45, bold: 1 });
  S.cap = 'ВНУТРЕННИЙ ЦИКЛ ПРОХОДИТ ВСЕ 4 ЗНАЧЕНИЯ — ТРИЖДЫ';
};

/* =====================================================================
   ФОРМАТ СТРАНИЦЫ ДЛЯ КАЖДОЙ СЦЕНЫ
   Не только схема справа: у каждой сцены своя раскладка ВСЕЙ страницы —
   где окно с элементами, где карточка с текстом, какого она размера и
   кегля, куда смотрит свечение, как повёрнута сетка и какой акцент.
   Все эти числа между сценами интерполируются так же, как атомы.
   Координаты — доли окна браузера.
   ===================================================================== */
const ACC = { mint: COL.mint, sky: COL.sky, amber: COL.amber, violet: COL.violet, coral: COL.coral, pink: COL.pink };

/* sx sy sw sh — окно сцены · cx cy cw — центр и ширина карточки · fs — кегль · ba — плотность фона карточки */
const PRESET = {
  HERO: { sx: 0.44, sy: 0.08, sw: 0.56, sh: 0.92, cx: 0.255, cy: 0.54, cw: 0.43, fs: 1.0, ba: 0, fa: 0.0, fr: 40 },
  FIN:  { sx: 0.04, sy: 0.08, sw: 0.54, sh: 0.92, cx: 0.77, cy: 0.54, cw: 0.40, fs: 1.05, ba: 0, fa: 0.0, fr: 40 },
  L:    { sx: 0.42, sy: 0.09, sw: 0.57, sh: 0.89, cx: 0.215, cy: 0.54, cw: 0.36, fs: 1, ba: 0.84, fa: 0.55, fr: 28 },
  R:    { sx: 0.01, sy: 0.09, sw: 0.57, sh: 0.89, cx: 0.785, cy: 0.54, cw: 0.36, fs: 1, ba: 0.84, fa: 0.55, fr: 28 },
  LN:   { sx: 0.33, sy: 0.09, sw: 0.66, sh: 0.89, cx: 0.165, cy: 0.54, cw: 0.27, fs: 0.94, ba: 0.62, fa: 0.3, fr: 12 },
  RN:   { sx: 0.01, sy: 0.09, sw: 0.66, sh: 0.89, cx: 0.835, cy: 0.54, cw: 0.27, fs: 0.94, ba: 0.62, fa: 0.3, fr: 12 },
  RW:   { sx: 0.01, sy: 0.09, sw: 0.55, sh: 0.89, cx: 0.775, cy: 0.54, cw: 0.41, fs: 1, ba: 0.9, fa: 0.55, fr: 28 },
  TOP:  { sx: 0.04, sy: 0.37, sw: 0.92, sh: 0.62, cx: 0.5, cy: 0.215, cw: 0.72, fs: 1.04, ba: 0.0, fa: 0.4, fr: 20 },
  BOT:  { sx: 0.04, sy: 0.09, sw: 0.92, sh: 0.62, cx: 0.5, cy: 0.84, cw: 0.72, fs: 1.04, ba: 0.0, fa: 0.4, fr: 20 }
};

const LAYOUT_OF = {
  hero: () => ['HERO', 'mint'],
  warmup: () => ['L', 'sky'],
  naive: () => ['RN', 'coral'], loopcode: () => ['L', 'mint'], defn: () => ['R', 'amber'],
  model: i => [i === 0 ? 'L' : i === 6 ? 'R' : 'LN', 'sky'],
  forhead: i => [i === 0 ? 'L' : 'TOP', 'violet'],
  letters: i => [i === 0 ? 'R' : 'BOT', 'violet'],
  enumerate: i => [i ? 'R' : 'L', 'pink'],
  zip: i => [i ? 'RN' : 'LN', 'pink'],
  rangeparams: () => ['TOP', 'amber'], rangeex: () => ['BOT', 'amber'],
  rangelab: () => ['RW', 'amber'], rangeobj: () => ['L', 'amber'],
  trace: i => [i === 0 ? 'L' : 'RN', 'mint'],
  while: i => [i === 0 ? 'R' : 'LN', 'sky'], whilestate: () => ['TOP', 'sky'],
  control: i => [i % 2 ? 'R' : 'L', 'coral'],
  nested: i => [i === 0 ? 'R' : 'LN', 'violet'], insight: () => ['L', 'violet'],
  bug: i => [i % 2 ? 'R' : 'L', i % 2 ? 'mint' : 'coral'],
  practice: i => [i === 0 ? 'R' : i === 1 ? 'L' : 'TOP', i === 2 ? 'mint' : 'sky'],
  synth: i => [['L', 'TOP', 'BOT'][i], 'amber'],
  finale: () => ['FIN', 'mint']
};

/** Полный вектор раскладки страницы для сцены id / шаг i. */
export function layoutFor(id, i, n) {
  const [name, acc] = (LAYOUT_OF[id] || (() => ['L', 'mint']))(i || 0);
  const P = PRESET[name], c = ACC[acc], hero = name === 'HERO' || name === 'FIN';
  const left = P.cx < 0.5;
  return {
    name, ...P,
    rot: hero ? 0 : (((n * 5) % 7) - 3) * 0.18,                       // лёгкий наклон карточки
    gx: (P.sx + P.sw / 2) * 100, gy: (P.sy + P.sh / 2) * 100,         // свечение следует за окном сцены
    ang: (((n * 53) % 11) - 5) * 1.3, gs: 0.85 + ((n * 7) % 5) * 0.12, // сетка поворачивается и меняет масштаб
    mx: left ? P.cx + 0.1 : P.cx - 0.1, my: name === 'TOP' ? 0.62 : name === 'BOT' ? 0.32 : 0.55,
    ms: hero ? 0.8 : name === 'TOP' || name === 'BOT' ? 0.46 : 0.62,
    mr: ((n * 29) % 9 - 4) * 1.4, ma: hero ? 0.05 : 0.065,
    ar: c[0], ag: c[1], ab: c[2]
  };
}

/** Телефон и планшет: окно сцены и карточка делят экран по вертикали; сторона чередуется. */
export function adaptMobile(L) {
  const top = L.cx > 0.5 || L.name === 'TOP';       // у «правых» и верхних раскладок текст сверху
  const o = { ...L, cx: 0.5, cw: 0.94, fs: Math.min(L.fs, 1.02) * 0.92, ba: Math.max(L.ba, 0.7), rot: 0, fa: Math.max(L.fa, 0.3), fr: 18 };
  if (top) { o.sx = 0.02; o.sy = 0.5; o.sw = 0.96; o.sh = 0.48; o.cy = 0.27; }
  else { o.sx = 0.02; o.sy = 0.08; o.sw = 0.96; o.sh = 0.46; o.cy = 0.77; }
  o.mx = 0.5; o.my = top ? 0.3 : 0.7; o.ms = 0.5;
  return o;
}
