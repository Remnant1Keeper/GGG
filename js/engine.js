/* =====================================================================
   ENGINE — единый пул «атомов» и непрерывный scroll-таймлайн.

   • Существует ровно N атомов. Они не создаются и не удаляются —
     только перемещаются, меняют размер, форму, цвет, подпись и роль.
   • Каждая «сцена» (beat) — это раскладка: какое состояние должен иметь
     каждый атом в ключевой точке статьи.
   • Между двумя ключевыми точками положение каждого атома — непрерывная
     функция scrollY (никаких триггеров и CSS-переходов).
   ===================================================================== */

export const VW = 1000;           // виртуальная ширина сцены
export const VH = 760;            // виртуальная высота сцены
export const N = 92;              // количество атомов

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);

export const DEF = Object.freeze({
  x: 500, y: 380, w: 16, h: 16, rot: 0, r: 1,
  fill: [51, 65, 85, 1], stroke: [0, 0, 0, 0], tc: [226, 232, 240, 1],
  a: 1, fs: 24, glow: 0, sh: 0, lrot: 0, ly: 0, z: 2,
  label: '', mono: 1, bold: 0, anim: null
});

export const motion = { amount: 1 };

/* ---------- ФОРМАТ СТРАНИЦЫ ----------
   Раскладка всей страницы — тоже вектор чисел, который непрерывно
   интерполируется по прокрутке: окно сцены, карточка с текстом, её кегль и
   прозрачность, подпись, фоновая сетка, водяной знак, рамка и акцентный цвет. */
export const LKEYS = ['sx', 'sy', 'sw', 'sh', 'cx', 'cy', 'cw', 'fs', 'ba', 'rot', 'gx', 'gy', 'ang', 'gs',
  'mx', 'my', 'ms', 'mr', 'ma', 'fa', 'fr', 'ar', 'ag', 'ab'];
export function mixLayout(A, B, t, out) {
  for (let i = 0; i < LKEYS.length; i++) { const k = LKEYS[i]; out[k] = A[k] + (B[k] - A[k]) * t; }
  return out;
}

/* ---------- детерминированный генератор ---------- */
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- «пыль»: атомы, которым в сцене не нашлось роли ---------- */
const DUSTC = [[94, 234, 212], [251, 191, 36], [167, 139, 250], [56, 189, 248], [251, 113, 133], [148, 163, 184]];
const RND = [];       // индивидуальные случайные числа (для стаггера)
export const DP = []; // базовые параметры пыли
const DUST = [];      // переиспользуемые объекты состояния пыли
for (let i = 0; i < N; i++) {
  const r = rng(i * 977 + 31);
  RND.push(r());
  const c = DUSTC[Math.floor(r() * DUSTC.length)];
  const s = 6 + r() * 12;
  DP.push({
    x: -230 + r() * 1460, y: -110 + r() * 980,
    ax: 16 + r() * 40, ay: 20 + r() * 50,
    fx: 0.0012 + r() * 0.0016, fy: 0.001 + r() * 0.0014,
    ph: r() * 6.28, ph2: r() * 6.28, rv: (r() - 0.5) * 0.12, s, sq: r() > 0.5
  });
  DUST.push({ ...DEF, w: s, h: s, r: DP[i].sq ? 0.28 : 1, z: 1,
    fill: [c[0], c[1], c[2], 0.2 + r() * 0.3], stroke: [c[0], c[1], c[2], 0.0] });
}
function dustState(i) {
  // Неиспользуемые атомы не превращаются в декоративную «пыль».
  // Они остаются частью фиксированного пула, но скрыты, пока не получат смысловую роль.
  const D = DUST[i];
  D.x = -1200; D.y = -1200; D.a = 0; D.glow = 0;
  return D;
}

/* ---------- Сцена: список «ролей», которые нужно раздать атомам ---------- */
export class Scene {
  constructor() { this.entries = []; this.cap = ''; this.text = ''; }
  put(key, st, from, into) {
    const s = Object.assign({}, DEF, st);
    if (st.rp !== undefined) s.r = Math.min(1, st.rp / (Math.max(1, Math.min(s.w, s.h)) / 2));
    this.entries.push({ key, s, from, into });
    return s;
  }
}

/* ---------- компиляция: раздача ролей атомам ----------
   1) ключ, который был в предыдущей сцене, остаётся у того же атома;
   2) новые роли получают ближайший свободный атом;
   3) роль с from — «деление»: свободный атом сперва прячется под родителем
      и затем расходится от него. */
export function compile(beats, build) {
  // Сначала строим описание всех сцен и определяем повторяющиеся ключи.
  // Самые устойчивые 48 ключей получают постоянные атомы; оставшиеся 44
  // используются как рабочий пул для локальных токенов и одноразовых ролей.
  const scenes = beats.map(b => {
    const S = new Scene();
    build(b, S);
    return { beat: b, scene: S };
  });
  const frequency = new Map();
  for (const { scene } of scenes) for (const e of scene.entries)
    frequency.set(e.key, (frequency.get(e.key) || 0) + 1);
  const stableKeys = [...frequency.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.min(48, frequency.size))
    .map(([key]) => key);
  const stableIndex = new Map(stableKeys.map((key, i) => [key, i]));
  const dynamicStart = stableKeys.length;
  const lastPose = new Map();
  let prev = null;

  for (const { beat: b, scene: S } of scenes) {
    const states = new Array(N).fill(null);
    const keys = new Map();
    const used = new Uint8Array(N);
    const rest = [];

    // Смысловые ключи из постоянного реестра всегда возвращаются к своему атому.
    for (const e of S.entries) {
      const fixed = stableIndex.get(e.key);
      if (fixed !== undefined && !used[fixed]) {
        used[fixed] = 1; states[fixed] = e.s; keys.set(e.key, fixed);
        lastPose.set(e.key, e.s);
      } else rest.push(e);
    }

    // Остальные роли используют только динамическую часть пула.
    for (const e of rest) {
      const par = e.from !== undefined
        ? (prev?.keys.get(e.from) ?? stableIndex.get(e.from))
        : undefined;
      let best = -1;
      const old = prev?.keys.get(e.key);
      if (old !== undefined && old >= dynamicStart && !used[old]) best = old;

      for (let pass = 0; pass < 2 && best < 0; pass++) {
        let bd = 1e18;
        for (let i = dynamicStart; i < N; i++) {
          if (used[i]) continue;
          const ps = prev?.states[i];
          if (par !== undefined && pass === 0 && ps) continue;
          let ax, ay;
          const parentPose = par !== undefined ? (prev?.states[par] || lastPose.get(e.from)) : null;
          if (parentPose) { ax = parentPose.x; ay = parentPose.y; }
          else if (ps) { ax = ps.x; ay = ps.y; }
          else { ax = DP[i].x; ay = DP[i].y; }
          let d = Math.hypot(ax - e.s.x, ay - e.s.y);
          if (ps && par === undefined) d *= 0.7;
          if (d < bd) { bd = d; best = i; }
        }
      }
      if (best < 0) { console.warn('Пул атомов исчерпан:', b.id, b.i, e.key); continue; }
      used[best] = 1; states[best] = e.s; keys.set(e.key, best); lastPose.set(e.key, e.s);
      if (par !== undefined && prev && !prev.states[best]) {
        const P = prev.states[par] || lastPose.get(e.from);
        if (P) prev.states[best] = Object.assign({}, P, { a: 0, glow: 0, z: Math.max(0, P.z - 0.1) });
      }
    }
    // Слияние: атом сохраняет собственную идентичность, но превращается
    // в маленькую смысловую часть принимающего объекта (идея pip из варианта 2).
    const mergeGroups = new Map();
    for (const e of S.entries) if (e.into) {
      if (!mergeGroups.has(e.into)) mergeGroups.set(e.into, []);
      mergeGroups.get(e.into).push(e);
    }
    for (const [hostKey, children] of mergeGroups) {
      const hostIndex = keys.get(hostKey);
      const host = hostIndex === undefined ? null : states[hostIndex];
      if (!host) continue;
      const diameter = Math.max(5, Math.min(13, host.h * 0.11, host.w / (children.length * 2.2)));
      const gap = diameter * 1.65;
      children.forEach((entry, slot) => {
        const idx = keys.get(entry.key);
        if (idx === undefined || idx === hostIndex) return;
        const atom = states[idx];
        atom.x = host.x + (slot - (children.length - 1) / 2) * gap;
        atom.y = host.y + host.h * 0.37;
        atom.w = diameter; atom.h = diameter; atom.r = 1;
        atom.label = ''; atom.fs = 0; atom.ly = 0; atom.lrot = 0;
        atom.a = host.a; atom.z = host.z + 2; atom.glow = 0.18;
        lastPose.set(entry.key, atom);
      });
    }

    b.states = states; b.cap = S.cap; b.text = S.text;
    prev = { states, keys };
  }
}

/* ---------- Сцена на экране ---------- */
const mixCol = (a, b, t) =>
  `rgba(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)},${(a[3] + (b[3] - a[3]) * t).toFixed(3)})`;

export class Stage {
  constructor(root) {
    this.root = root;
    this.els = []; this.spans = []; this.hid = new Uint8Array(N);
    this.k = 1; this.ox = 0; this.oy = 0; this.rect = { x: 0, y: 0, w: 1, h: 1 }; this.lay = {}; this.y = 0;
    this.lastLabel = new Array(N).fill('');
    this.lastClip = new Array(N).fill('');
    for (let i = 0; i < N; i++) {
      const el = document.createElement('div');
      el.className = 'atom';
      const sp = document.createElement('span');
      el.appendChild(sp);
      root.appendChild(el);
      this.els.push(el); this.spans.push(sp);
    }
  }

  /* окно, в которое вписывается виртуальная сцена 1000×760: берётся из текущей раскладки страницы */
  fit(L) {
    const vw = innerWidth, vh = innerHeight;
    const x0 = L.sx * vw, y0 = L.sy * vh, w = Math.max(40, L.sw * vw), h = Math.max(40, L.sh * vh);
    this.k = Math.min(w * 0.97 / VW, h * 0.95 / VH);
    this.ox = x0 + (w - VW * this.k) / 2;
    this.oy = y0 + (h - VH * this.k) / 2;
    this.rect = { x: x0, y: y0, w, h };
    return this.rect;
  }

  getState(beat, i, y) {
    const s = beat.states[i];
    if (!s) return dustState(i);
    if (!s.anim) return s;
    return Object.assign({}, s, s.anim(y - beat.anchor));
  }

  /* Найти сегмент таймлайна по положению прокрутки */
  locate(y, beats) {
    const n = beats.length - 1;
    if (y <= beats[0].anchor) return { a: 0, b: 0, raw: 0, hold: 0.1 };
    if (y >= beats[n].anchor) return { a: n, b: n, raw: 0, hold: 0.1 };
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (beats[m].anchor <= y) lo = m; else hi = m; }
    const A = beats[lo], B = beats[hi];
    const u = (y - A.anchor) / (B.anchor - A.anchor);
    const hold = Math.min(A.hold, B.hold);
    return { a: lo, b: hi, raw: clamp((u - hold) / (1 - 2 * hold)), hold };
  }

  render(y, beats) {
    const seg = this.locate(y, beats);
    const A = beats[seg.a], B = beats[seg.b];
    const stag = seg.hold < 0.08 ? 0.18 : 0.45;
    const te = A === B ? 0 : ease(seg.raw);
    mixLayout(A.lay, B.lay, te, this.lay);          // формат всей страницы
    this.fit(this.lay);
    this.y = y;
    for (let i = 0; i < N; i++) {
      const sa = this.getState(A, i, y);
      const sb = A === B ? sa : this.getState(B, i, y);
      const tr = clamp(seg.raw * (1 + stag) - stag * RND[i]);
      this.paint(i, sa, sb, A === B ? 0 : ease(tr));
    }
    return { near: seg.raw > 0.5 ? seg.b : seg.a, seg, te, lay: this.lay, rect: this.rect };
  }

  paint(i, A, B, t) {
    const k = this.k, el = this.els[i];
    const m = p => A[p] + (B[p] - A[p]) * t;
    const w = Math.max(0, m('w')) * k, h = Math.max(0, m('h')) * k, a = m('a');
    if (a < 0.01 || w < 0.5 || h < 0.5) {
      if (!this.hid[i]) { el.style.visibility = 'hidden'; this.hid[i] = 1; }
      return;
    }
    if (this.hid[i]) { el.style.visibility = 'visible'; this.hid[i] = 0; }
    // «дыхание»: любой шаг прокрутки чуть сдвигает каждый элемент
    const br = motion.amount * Math.min(2.2, Math.min(w, h) * 0.06 + 0.6);
    const ph = this.y * 0.0042 + i * 1.7;
    const x = this.ox + m('x') * k + Math.cos(ph) * br, y = this.oy + m('y') * k + Math.sin(ph * 1.13) * br * 0.8;
    const st = el.style;
    st.width = w.toFixed(2) + 'px';
    st.height = h.toFixed(2) + 'px';
    st.transform = `translate3d(${(x - w / 2).toFixed(2)}px,${(y - h / 2).toFixed(2)}px,0) rotate(${m('rot').toFixed(2)}deg)`;
    st.opacity = a.toFixed(3);
    st.borderRadius = (m('r') * Math.min(w, h) / 2).toFixed(2) + 'px';
    st.background = mixCol(A.fill, B.fill, t);
    const sc = mixCol(A.stroke, B.stroke, t);
    const gl = m('glow');
    let sh = `inset 0 0 0 ${Math.max(1, 1.4 * k).toFixed(2)}px ${sc}`;
    if (gl > 0.02) {
      const g = t < 0.5 ? A.stroke : B.stroke;
      const ga = t < 0.5 ? A.fill : B.fill;
      const base = g[3] > 0.05 ? g : ga;
      sh += `, 0 0 ${(gl * 26 * k).toFixed(1)}px ${(gl * 2.5 * k).toFixed(1)}px rgba(${base[0] | 0},${base[1] | 0},${base[2] | 0},${(gl * 0.5).toFixed(3)})`;
    }
    st.boxShadow = sh;
    st.zIndex = String(Math.round((t < 0.5 ? A : B).z));
    const shp = m('sh');
    const clip = shp > 0.001 ? `polygon(0 0,100% ${(50 * shp).toFixed(1)}%,100% ${(100 - 50 * shp).toFixed(1)}%,0 100%)` : '';
    if (clip !== this.lastClip[i]) { st.clipPath = clip; this.lastClip[i] = clip; }

    /* подпись */
    const sp = this.spans[i];
    const la = A.label, lb = B.label;
    let label, lo = 1;
    if (la === lb) label = la;
    else if (t < 0.5) { label = la; lo = 1 - t * 2; }
    else { label = lb; lo = t * 2 - 1; }
    if (label !== this.lastLabel[i]) { sp.textContent = label; this.lastLabel[i] = label; }
    const side = t < 0.5 ? A : B;
    const ss = sp.style;
    ss.opacity = lo.toFixed(3);
    ss.fontSize = (m('fs') * k).toFixed(2) + 'px';
    ss.color = mixCol(A.tc, B.tc, t);
    ss.fontFamily = side.mono ? 'var(--mono)' : 'var(--sans)';
    ss.fontWeight = side.bold ? '700' : '500';
    const ly = m('ly') * k, lr = m('lrot');
    ss.transform = (ly || lr) ? `translateY(${ly.toFixed(2)}px) rotate(${lr.toFixed(2)}deg)` : '';
  }
}
