/* =====================================================================
   main.js — сборка статьи.
   1. Разворачивает блоки .steps в короткие «шаги».
   2. Компилирует раскладки сцен для единого пула атомов и раскладки
      ВСЕЙ страницы (окно сцены, карточка, рамка, сетка, водяной знак, акцент).
   3. Привязывает таймлайн к положению прокрутки; стрелки ↑ ↓ на клавиатуре
      и тихая стрелка в углу переходят к следующей / предыдущей сцене.
   4. Лаборатория range().
   ===================================================================== */
import { Stage, compile, motion, clamp } from './engine.js';
import { SCENES, LAB, layoutFor, adaptMobile } from './scenes.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) motion.amount = 0;

/* ---------- 1. шаги ---------- */
$$('.steps').forEach(box => {
  const id = box.dataset.beat, from = Number(box.dataset.from), count = Number(box.dataset.count);
  for (let j = 0; j < count; j++) {
    const el = document.createElement('div');
    el.className = 'beat mini';
    el.dataset.beat = id; el.dataset.i = String(from + j);
    el.innerHTML = '<div class="card mini-card"><p></p></div>';
    box.appendChild(el);
  }
});

/* ---------- 2. сцены ---------- */
const beats = $$('.beat').map((el, n) => ({
  el, n, id: el.dataset.beat, i: Number(el.dataset.i || 0),
  hold: Number(el.dataset.hold || (el.classList.contains('mini') ? 0.04 : 0.16)),
  chapter: el.closest('.chapter'), card: $('.card', el), anchor: 0, states: null,
  deskLay: null, lay: null
}));
const build = (b, S) => {
  const fn = SCENES[b.id];
  if (!fn) throw new Error('Нет сцены: ' + b.id);
  fn(S, b.i);
};
const fillMini = () => beats.forEach(b => { if (b.el.classList.contains('mini')) $('p', b.el).innerHTML = b.text || ''; });
compile(beats, build);
beats.forEach(b => { b.deskLay = layoutFor(b.id, b.i, b.n); });
fillMini();

const stage = new Stage($('#stage'));
const chapters = $$('.chapter');
const nav = $('#nav');
chapters.forEach(ch => {
  const a = document.createElement('a');
  a.href = '#' + ch.id; a.textContent = ch.dataset.title; a.dataset.ch = ch.id;
  nav.appendChild(a);
});

/* ---------- 3. формат страницы ---------- */
const root = document.documentElement.style;
const bgEl = $('#bg'), markEl = $('#mark'), frameEl = $('#frame'), capEl = $('#stagecap');
const progressBar = $('#progress i'), capText = $('#cap-text'), capChapter = $('#cap-chapter');
const ctxCh = $('#ctx-ch'), ctxN = $('#ctx-n'), prevBtn = $('#prev-scene'), nextBtn = $('#next-scene');
let mobile = innerWidth < 960, capH = 40;

function applyViewport() {
  mobile = innerWidth < 960;
  beats.forEach(b => { b.lay = mobile ? adaptMobile(b.deskLay) : b.deskLay; });
  capH = capEl.offsetHeight || 40;
}

let lastAc = '', shownBeat = -1, shownMark = null, shownChapter = null;
const live = new Set();
const smooth = t => t * t * (3 - 2 * t);

function paintPage(res) {
  const { seg, lay: L, rect } = res;
  const vw = innerWidth, vh = innerHeight, raw = seg.raw;
  const A = beats[seg.a], B = beats[seg.b];

  /* акцент и фон */
  const ac = `${L.ar | 0}, ${L.ag | 0}, ${L.ab | 0}`;
  if (ac !== lastAc) { root.setProperty('--ac', ac); lastAc = ac; }
  const bs = bgEl.style;
  bs.setProperty('--gx', L.gx.toFixed(1) + '%');
  bs.setProperty('--gy', L.gy.toFixed(1) + '%');
  bs.setProperty('--ang', L.ang.toFixed(2) + 'deg');
  bs.setProperty('--gs', L.gs.toFixed(3));

  /* рамка сцены */
  const fs = frameEl.style;
  fs.transform = `translate3d(${rect.x.toFixed(1)}px,${rect.y.toFixed(1)}px,0)`;
  fs.width = rect.w.toFixed(1) + 'px'; fs.height = rect.h.toFixed(1) + 'px';
  fs.borderRadius = L.fr.toFixed(1) + 'px'; fs.opacity = L.fa.toFixed(3);

  /* водяной знак главы: при смене главы цифра «схлопывается» и проявляется новая */
  const mk = (raw > 0.5 ? B : A).chapter;
  const mt = mk ? mk.dataset.mark : '';
  if (mt !== shownMark) { markEl.textContent = mt; shownMark = mt; }
  const flip = A.chapter === B.chapter ? 1 : Math.abs(raw * 2 - 1);
  markEl.style.fontSize = (L.ms * vh).toFixed(1) + 'px';
  markEl.style.opacity = (L.ma * 2.4 * flip).toFixed(3);
  markEl.style.transform = `translate3d(${(L.mx * vw).toFixed(1)}px,${(L.my * vh).toFixed(1)}px,0) translate(-50%,-50%) rotate(${L.mr.toFixed(2)}deg) scale(${(0.9 + 0.1 * flip).toFixed(3)})`;

  /* подпись сцены следует за окном */
  capEl.style.transform = `translate3d(${(rect.x + 20).toFixed(1)}px,${(rect.y + rect.h - capH - 12).toFixed(1)}px,0)`;

  /* карточки: две соседние сцены делят одну и ту же движущуюся раскладку */
  const now = new Set();
  const show = (b, o) => {
    if (!b.card || o < 0.01) return;
    now.add(b);
    const w = Math.min(L.cw * vw, mobile ? vw - 16 : 720);
    const st = b.card.style;
    st.setProperty('--fs', L.fs.toFixed(3));
    st.setProperty('--ba', L.ba.toFixed(3));
    st.width = Math.round(w / 4) * 4 + 'px';
    st.transform = `translate3d(${(L.cx * vw).toFixed(1)}px,${(L.cy * vh).toFixed(1)}px,0) translate(-50%,-50%) rotate(${L.rot.toFixed(2)}deg)`;
    st.opacity = o.toFixed(3);
    st.visibility = 'visible';
    b.card.classList.toggle('on', o > 0.6);
  };
  if (A === B) show(A, 1);
  else {
    show(A, 1 - smooth(clamp((raw - 0.08) / 0.42)));
    show(B, smooth(clamp((raw - 0.5) / 0.42)));
  }
  live.forEach(b => { if (!now.has(b)) { b.card.style.visibility = 'hidden'; b.card.style.opacity = '0'; b.card.classList.remove('on'); } });
  live.clear(); now.forEach(b => live.add(b));
}

/* ---------- 4. таймлайн ---------- */
function computeAnchors() {
  const sy = scrollY;
  let last = -Infinity;
  beats.forEach(b => {
    let a = b.el.getBoundingClientRect().top + sy;
    if (a <= last) a = last + 1;
    b.anchor = a; last = a;
  });
}

function draw() {
  const res = stage.render(cur, beats);
  paintPage(res);
  const max = document.documentElement.scrollHeight - innerHeight;
  progressBar.style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 0) + '%';
  const { near } = res;
  if (near !== shownBeat) {
    shownBeat = near;
    const b = beats[near];
    capText.textContent = b.cap || '';
    ctxN.textContent = `${String(near + 1).padStart(2, '0')} / ${beats.length}`;
    prevBtn.classList.toggle('off', near === 0);
    nextBtn.classList.toggle('off', near === beats.length - 1);
    if (b.chapter !== shownChapter) {
      shownChapter = b.chapter;
      const t = b.chapter ? b.chapter.dataset.title : '';
      capChapter.textContent = t; ctxCh.textContent = t;
      $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.ch === (b.chapter && b.chapter.id)));
    }
    capH = capEl.offsetHeight || capH;
  }
}

let cur = scrollY, target = scrollY, raf = 0, lastT = 0;
function tick(now) {
  raf = 0;
  const dt = Math.min(64, now - (lastT || now)); lastT = now;
  const d = target - cur;
  if (reduced || Math.abs(d) < 0.2) cur = target;
  else cur += d * (1 - Math.exp(-dt / 55));
  draw();
  if (cur !== target) raf = requestAnimationFrame(tick); else lastT = 0;
}
function kick() { target = scrollY; if (!raf) raf = requestAnimationFrame(tick); }
addEventListener('scroll', kick, { passive: true });

function relayout() { applyViewport(); computeAnchors(); target = scrollY; cur = scrollY; draw(); }
addEventListener('resize', relayout);
if ('ResizeObserver' in window) new ResizeObserver(() => { computeAnchors(); draw(); }).observe($('#article'));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

/* ---------- 5. переходы между сценами: стрелки, клавиатура, меню ---------- */
let tween = null, goal = -1;
const ioCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function stopTween() { if (tween) { cancelAnimationFrame(tween.raf); tween = null; } goal = -1; }

function scrollSmooth(y) {
  stopTween();
  const from = scrollY, to = Math.max(0, Math.round(y)), dist = Math.abs(to - from);
  if (reduced || dist < 2) { scrollTo(0, to); return; }
  const dur = clamp(450 + dist * 0.32, 600, 1250), t0 = performance.now();
  const st = { raf: 0 }; tween = st;
  const frame = now => {
    const u = clamp((now - t0) / dur);
    scrollTo(0, from + (to - from) * ioCubic(u));
    if (u < 1) st.raf = requestAnimationFrame(frame);
    else { tween = null; goal = -1; }
  };
  st.raf = requestAnimationFrame(frame);
}

function currentIndex() {
  if (goal >= 0 && tween) return goal;
  let best = 0, bd = Infinity;
  beats.forEach((b, i) => { const d = Math.abs(b.anchor - scrollY); if (d < bd) { bd = d; best = i; } });
  return best;
}
function goTo(i) {
  i = clamp(i, 0, beats.length - 1);
  scrollSmooth(beats[i].anchor);
  goal = i;
}
function stepScene(d) {
  const i = currentIndex();
  let j = i + d;
  if (!tween && Math.abs(beats[i].anchor - scrollY) >= 2) {
    // стоим между сценами: ближайшая сцена в нужную сторону, а не пропуск через одну
    const passed = beats[i].anchor < scrollY;
    j = d > 0 ? (passed ? i + 1 : i) : (passed ? i : i - 1);
  }
  goTo(j);
}

addEventListener('keydown', e => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  let d = 0, abs = -1;
  if (e.key === 'ArrowDown' || e.key === 'PageDown') d = 1;
  else if (e.key === 'ArrowUp' || e.key === 'PageUp') d = -1;
  else if (e.key === 'Home') abs = 0;
  else if (e.key === 'End') abs = beats.length - 1;
  else return;
  e.preventDefault();
  if (e.repeat && tween) return;           // удержание клавиши — по одной сцене за переход
  if (abs >= 0) goTo(abs); else stepScene(d);
});
['wheel', 'touchstart', 'mousedown'].forEach(ev => addEventListener(ev, stopTween, { passive: true }));

nextBtn.addEventListener('click', () => stepScene(1));
prevBtn.addEventListener('click', () => stepScene(-1));
nav.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  e.preventDefault();
  const i = beats.findIndex(b => b.chapter && b.chapter.id === a.dataset.ch);
  if (i >= 0) goTo(i);
});
$('.brand').addEventListener('click', e => { e.preventDefault(); goTo(0); });
$('#to-top').addEventListener('click', () => goTo(0));

/* ---------- 6. лаборатория range() ---------- */
const inputs = { start: $('#range-start'), stop: $('#range-stop'), step: $('#range-step') };
const num = v => (v.trim() === '' ? NaN : Number(v));
const fmt = n => (Object.is(n, -0) ? '0' : String(n));
const plural = (n, a, b, c) => (n === 1 ? a : n < 5 ? b : c);

function renderLabText() {
  const { start, stop, step } = LAB;
  const msg = $('#range-message'), hint = $('#range-hint');
  msg.classList.remove('bad'); hint.classList.remove('error');
  const bad = html => { msg.classList.add('bad'); msg.innerHTML = html; hint.classList.add('error'); };
  if ([start, stop, step].some(n => !Number.isInteger(n))) {
    bad('<strong>Проверь параметры.</strong><span>Для этого примера введи целые числа во все три поля.</span>');
    hint.textContent = 'Пустое поле не считается нулём. Заполни start, stop и step.'; return;
  }
  if (start < -10 || start > 20 || stop < -10 || stop > 20 || Math.abs(step) > 20) {
    bad('<strong>Слишком большие значения для этой демонстрации.</strong><span>Используй start и stop от −10 до 20, а step от −20 до 20.</span>');
    hint.textContent = 'Ограничение относится только к визуальной лаборатории, не к Python.'; return;
  }
  if (step === 0) {
    bad('<strong>В Python range() не принимает step = 0.</strong><span>Шаг должен изменять значение. Нулевой шаг вызывает ValueError.</span>');
    hint.textContent = 'Измени шаг на положительное или отрицательное целое число.'; return;
  }
  const vals = [];
  if (step > 0) for (let v = start; v < stop; v += step) vals.push(v);
  else for (let v = start; v > stop; v += step) vals.push(v);
  if (vals.length) {
    msg.innerHTML = `<strong>Будет ${vals.length} ${plural(vals.length, 'итерация', 'итерации', 'итераций')}.</strong><span>Значения: ${vals.map(fmt).join(', ')}. Правая граница ${fmt(stop)} не включается.</span>`;
    const last = vals[vals.length - 1];
    hint.textContent = step > 0
      ? `Шаг +${step}: после ${fmt(last)} следующее значение было бы ${fmt(last + step)}, но оно уже не меньше stop.`
      : `Шаг ${step}: после ${fmt(last)} следующее значение было бы ${fmt(last + step)}, но оно уже не больше stop.`;
  } else {
    msg.innerHTML = '<strong>Тело цикла не выполнится ни разу.</strong><span>range() создаёт пустую последовательность: Python сразу переходит к команде после цикла.</span>';
    if (start === stop) hint.textContent = `start и stop равны ${fmt(start)}. Правая граница не включается, поэтому диапазон пуст. Если нужно дважды вывести одно и то же число, используй for _ in range(2): print(${fmt(start)}).`;
    else if (step > 0) hint.textContent = `Шаг положительный (${step}), но start (${start}) уже больше stop (${stop}). Для движения вниз нужен отрицательный шаг, например ${-Math.abs(step)}.`;
    else hint.textContent = `Шаг отрицательный (${step}), но start (${start}) меньше stop (${stop}). Для движения вверх нужен положительный шаг, например ${Math.abs(step)}.`;
  }
}
function updateLab() {
  LAB.start = num(inputs.start.value); LAB.stop = num(inputs.stop.value); LAB.step = num(inputs.step.value);
  renderLabText();
  compile(beats, build);           // те же атомы, новая раскладка лаборатории
  fillMini();
  draw();
}
Object.values(inputs).forEach(i => i.addEventListener('input', updateLab));
const PRESETS = { ascending: [1, 6, 1], descending: [5, 0, -1], same: [2, 2, 1], empty: [1, 5, -1] };
$$('[data-range]').forEach(btn => btn.addEventListener('click', () => {
  const p = PRESETS[btn.dataset.range];
  inputs.start.value = p[0]; inputs.stop.value = p[1]; inputs.step.value = p[2];
  updateLab();
}));
$('#range-reset').addEventListener('click', () => { inputs.start.value = 1; inputs.stop.value = 6; inputs.step.value = 1; updateLab(); });

/* ---------- старт ---------- */
renderLabText();
relayout();

// отладка из консоли: SCROLLTHEORY.go(5), SCROLLTHEORY.beats
window.SCROLLTHEORY = { go: goTo, next: () => stepScene(1), prev: () => stepScene(-1), beats, stage };

/* ---------- 7. прогноз до трассировки ---------- */
const predictionFeedback = $('#prediction-feedback');
$$('[data-answer]').forEach(btn => btn.addEventListener('click', () => {
  const correct = btn.dataset.answer === 'b';
  $$('.choice').forEach(choice => {
    choice.classList.toggle('selected', choice === btn);
    choice.classList.toggle('correct', choice.dataset.answer === 'b');
    choice.classList.toggle('incorrect', choice === btn && !correct);
    choice.disabled = true;
  });
  predictionFeedback.textContent = correct
    ? 'Верно. range(1, 6) выдаёт 1, 2, 3, 4, 5: граница 6 не включается.'
    : 'Не совсем. Вспомни: stop — исключённая граница. Правильный вывод: 1, 2, 3, 4, 5.';
  predictionFeedback.classList.toggle('good', correct);
  predictionFeedback.classList.toggle('needs-review', !correct);
}));
