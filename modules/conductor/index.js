import { createEnsemble } from './ensemble.js';
import { createGestures, initialIntent, intentPoint } from './gestures.js';
import { tracks } from '../music/score.js';

const limit = (n, min, max) => Math.min(max, Math.max(min, n));
const labels = { energy: 'גודל ההרכב', color: 'צבע האקורד', spread: 'רוחב ההרמוניה' };
const defaults = {
  playing: false,
  step: 0,
  beat: 1,
  bar: 1,
  bpm: 86,
  hits: [],
  intent: initialIntent,
  applied: initialIntent,
  charge: 0,
};
const colorName = (n) => (n < -0.32 ? 'כהה' : n > 0.32 ? 'בהיר' : 'אמצע');
function moveTo(node, p) {
  node.style.setProperty('--cd-x', limit(p.x, 0, 1) * 100 + '%');
  node.style.setProperty('--cd-y', limit(p.y, 0, 1) * 100 + '%');
}
function slider(kind, value) {
  return (
    '<label class="cd-field"><span>' +
    labels[kind] +
    '</span><output data-readout="' +
    kind +
    '"></output><input type="range" dir="ltr" data-level="' +
    kind +
    '" min="' +
    (kind === 'color' ? -1 : 0) +
    '" max="1" step=".05" value="' +
    value +
    '"></label>'
  );
}
export function mountConductor(root, ctx) {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./conductor.css', import.meta.url).href;
  document.head.append(style);
  const shell = document.createElement('section');
  shell.className = 'cd-room';
  shell.dir = 'rtl';
  shell.lang = 'he';
  shell.innerHTML =
    '<header class="cd-head"><div><p>תזמורת רגאיי חיה</p><h1>חדר הניצוח</h1></div><button type="button" data-exit>לתחנות היצירה</button></header>' +
    '<p class="cd-lead" id="cd-lead">נוגעים פעם אחת להפעלת השמע. מחזיקים ומחליקים למעלה כדי להזמין נגנים, לצדדים כדי לשנות אקורד, ומשחררים כדי לסמן כניסה.</p>' +
    '<div class="cd-layout"><section class="cd-stage" aria-label="הבמה ומשטח הניצוח">' +
    '<div class="cd-stagebar"><div class="cd-live"><span></span><b data-live>הבמה מוכנה</b></div><div class="cd-beats" aria-label="ארבע הפעימות בתיבה"><bdi data-tempo></bdi><div dir="ltr"><i></i><i></i><i></i><i></i></div></div></div>' +
    '<div class="cd-public" aria-hidden="true"><div class="cd-crowd cd-far"></div><div class="cd-crowd cd-near"></div></div>' +
    '<div class="cd-instrument"><span class="cd-player cd-horn-player" aria-hidden="true"></span><span class="cd-player cd-bass-player" aria-hidden="true"></span><div class="cd-pad" dir="ltr" role="group" aria-label="טבעת הניצוח, משטח מגע ומקלדת" aria-describedby="cd-lead cd-more" tabindex="0">' +
    '<div class="cd-rims"></div><div class="cd-target"></div><div class="cd-sight"><i></i><i></i></div>' +
    '<span class="cd-axis cd-n" dir="rtl">↑ עוד נגנים</span><span class="cd-axis cd-w" dir="rtl">כהה</span><span class="cd-axis cd-e" dir="rtl">בהיר</span><span class="cd-axis cd-s" dir="rtl">הרכב קטן</span>' +
    '<div class="cd-center" dir="rtl"><b data-center>נגיעה להפעלת הלהקה</b><span data-center-hint>ואז מחזיקים ומחליקים</span></div>' +
    '<span class="cd-applied" aria-hidden="true"></span><span class="cd-hand" aria-hidden="true"><i></i></span><i class="cd-bridge" hidden></i><span class="cd-contact" hidden></span><span class="cd-contact cd-second" hidden></span></div></div>' +
    '<div class="cd-feedback"><div class="cd-charge"><span>מתח הכניסה</span><i><b></b></i></div><span data-signal>מוכנים לסימן</span></div>' +
    '<div class="cd-lamps" aria-label="כלים שנשמעים עכשיו">' +
    tracks.map((t) => '<span data-hit="' + t.id + '"><i></i>' + t.label + '</span>').join('') +
    '</div>' +
    '</section><div class="cd-controls">' +
    '<div class="cd-playback"><button type="button" class="cd-primary" data-start>▶ הפעלת התזמורת</button><button type="button" class="cd-primary" data-stop hidden>■ עצירה</button></div>' +
    '<div class="cd-cues"><button type="button" data-cue>↗ סימן כניסה</button><button type="button" data-dub-throw>◎ זריקת דאב</button></div>' +
    '<p class="cd-help" id="cd-more">שתי אצבעות מתרחקות פותחות הרמוניה. הקפה לאורך הטבעת שולחת הד לשתי פעימות.</p>' +
    '<details class="cd-panel"><summary>שליטה ביד אחת ובמקלדת</summary><div class="cd-sliders">' +
    slider('energy', initialIntent.energy) +
    slider('color', initialIntent.color) +
    slider('spread', initialIntent.spread) +
    '</div>' +
    '<p>כשהטבעת במיקוד, חצים למעלה ולמטה משנים את גודל ההרכב. ימינה ושמאלה משנים את צבע האקורד. פלוס ומינוס משנים רוחב. רווח מסמן כניסה, D שולח דאב ו־Escape עוצר.</p></details>' +
    '<p class="cd-status" role="status" aria-live="polite" aria-atomic="true"></p></div></div>';
  root.replaceChildren(shell);
  const $ = (s) => shell.querySelector(s),
    $$ = (s) => [...shell.querySelectorAll(s)];
  const pad = $('.cd-pad'),
    hands = $$('.cd-contact'),
    hand = $('.cd-hand'),
    landed = $('.cd-applied'),
    bridge = $('.cd-bridge');
  const beatLights = $$('.cd-beats i'),
    lamps = $$('[data-hit]'),
    sliders = $$('[data-level]');
  const signal = $('[data-signal]'),
    start = $('[data-start]'),
    stopButton = $('[data-stop]'),
    center = $('[data-center]'),
    hint = $('[data-center-hint]');
  const gesture = createGestures();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const abort = new AbortController();
  const on = (el, type, cb) => el.addEventListener(type, cb, { signal: abort.signal });
  let state = defaults,
    starting = false,
    closed = false,
    startToken = 0,
    lastAccentAt = -Infinity,
    lastAccentStep = -1,
    lastDubStep = -1;
  let controls = { ...initialIntent };
  function announcement(text) {
    const live = $('.cd-status');
    if (live.textContent !== text) live.textContent = text;
  }
  const round = (n) => Math.round(n * 100) / 100;
  function fingers() {
    const points = gesture.points;
    hands.forEach((node, i) => {
      node.hidden = !points[i];
      if (points[i]) moveTo(node, points[i]);
    });
    bridge.hidden = points.length !== 2;
    if (points.length === 2) {
      const [a, b] = points;
      bridge.style.left = a.x * 100 + '%';
      bridge.style.top = a.y * 100 + '%';
      bridge.style.width = Math.hypot(a.x - b.x, a.y - b.y) * 100 + '%';
      bridge.style.transform = 'rotate(' + Math.atan2(b.y - a.y, b.x - a.x) + 'rad)';
    }
    shell.dataset.touches = String(points.length);
  }
  function render(next) {
    if (closed) return;
    const prev = state;
    state = { ...defaults, ...next };
    const applied = state.applied || initialIntent;
    controls = { ...controls, ...state.intent };
    const { playing, charge, step, beat, hits, queued, accent, dub, dubLanded, queuedDub } = state;
    const charged = limit(Number(charge) || 0, 0, 1);
    if (accent && lastAccentStep !== step) {
      lastAccentStep = step;
      lastAccentAt = performance.now();
    }
    if (dubLanded) lastDubStep = step;
    // The fill lasts a beat. A busy frame can contain multiple audio ticks.
    const recent =
      playing && lastAccentStep >= 0 && (step - lastAccentStep < 4 || performance.now() - lastAccentAt < 350);
    Object.assign(shell.dataset, {
      playing: String(!!playing),
      queued: String(queued === 'accent'),
      accent: String(recent),
      dubQueued: String(!!queuedDub),
      dub: String(!!dub),
      charge: String(round(charged)),
      spread: String(round(controls.spread)),
      appliedEnergy: String(round(applied.energy)),
      appliedColor: String(round(applied.color)),
      appliedSpread: String(round(applied.spread)),
    });
    start.hidden = playing;
    start.textContent = starting && !playing ? '▶ נגיעה להפעלת השמע' : '▶ הפעלת התזמורת';
    stopButton.hidden = !playing && !starting;
    $('[data-live]').textContent =
      starting && !playing ? 'ממתינים להפעלת השמע' : playing ? 'התזמורת מנגנת' : 'הבמה מוכנה';
    if (state.bpm) $('[data-tempo]').textContent = state.bpm + ' BPM';
    beatLights.forEach((n, i) => n.classList.toggle('cd-beat', playing && beat === i + 1));
    for (const n of lamps) {
      const hit = playing && hits?.includes(n.dataset.hit);
      if (!reduced.matches) n.classList.toggle('cd-on', !!hit);
      else if (!playing || step % 4 === 0) n.classList.toggle('cd-on', !!hit);
      else if (hit) n.classList.add('cd-on');
    }

    const justDub = playing && step - lastDubStep >= 0 && step - lastDubStep < 8 && lastDubStep !== -1;
    $('.cd-horn-player').classList.toggle('cd-strike', !!playing && hits.includes('horns'));
    $('.cd-bass-player').classList.toggle('cd-strike', !!playing && hits.includes('bass'));
    if (queued === 'accent') signal.textContent = 'הכניסה מחכה לפעימה';
    else if (queuedDub) signal.textContent = 'הדאב מחכה לפעימה';
    else if (dub || justDub) signal.textContent = 'זריקת הדאב נשמעת';
    else if (recent) signal.textContent = 'ההרכב נכנס!';
    else if (controls.held) signal.textContent = charged >= 0.25 ? 'אפשר לשחרר לכניסה' : 'אוספים מתח…';
    else signal.textContent = playing ? 'מקשיבים לפעימה' : 'מוכנים לסימן';
    center.textContent = !playing
      ? 'נגיעה להפעלת הלהקה'
      : controls.held
        ? charged >= 0.25
          ? 'שחררו לכניסה'
          : 'מנצחים'
        : 'הלהקה איתכם';
    hint.textContent = !playing
      ? starting
        ? 'אם השמע ממתין, נוגעים שוב'
        : 'ואז מחזיקים ומחליקים'
      : controls.held
        ? gesture.points.length === 2
          ? 'רוחב ההרמוניה ' + Math.round(controls.spread * 100) + '%'
          : 'הוליכו את הצליל'
        : 'החזיקו לסימן הבא';
    $('.cd-charge b').style.transform = 'scaleX(' + charged + ')';
    moveTo(hand, intentPoint(controls));
    moveTo(landed, intentPoint(applied));
    pad.style.setProperty('--cd-spread', String(1 + controls.spread * 0.18));
    for (const slider of sliders) {
      const key = slider.dataset.level;
      slider.value = String(controls[key]);
      const label = key === 'color' ? colorName(controls.color) : Math.round(controls[key] * 100) + '%';
      slider.setAttribute('aria-valuetext', label);
      $('[data-readout="' + key + '"]').textContent = label;
    }
    if (queued === 'accent' && prev.queued !== 'accent') announcement('סימן הכניסה נקלט וממתין לפעימה.');
    else if (accent && !prev.accent) announcement('ההרכב נכנס על הפעימה.');
    if (dubLanded && !prev.dubLanded) announcement('זריקת הדאב נכנסה לשתי פעימות.');
    if (state.reason === 'interrupted' && prev.playing) {
      gesture.cancel();
      fingers();
      announcement('השמע נעצר. אפשר להפעיל שוב.');
    }
  }
  const ensemble = createEnsemble(render);
  function sendGesture(intent) {
    controls = { ...intent };
    ensemble.gesture(controls);
  }
  function begin() {
    if (closed || state.playing) return;
    if (starting) {
      unlockPending();
      return;
    }
    announcement('');
    starting = true;
    const own = ++startToken;
    render(state);
    let promise;
    try {
      promise = ensemble.start();
    } catch {
      promise = Promise.reject();
    }
    Promise.resolve(promise)
      .catch(() => {
        if (!closed && own === startToken) announcement('השמע לא נפתח. נסו שוב בכפתור הפעלת התזמורת.');
      })
      .finally(() => {
        if (!closed && own === startToken) {
          starting = false;
          render(state);
        }
      });
  }
  function unlockPending() {
    if (!closed && starting && !state.playing) {
      // Safari can grant playback on a native touchend, after pointerdown created the context.
      // A fresh tap on the visible play button can unlock that very same context.
      try {
        Promise.resolve(ensemble.unlock()).catch(() => {});
      } catch {}
    }
  }
  function stop() {
    ++startToken;
    starting = false;
    const ids = [...heldIds];
    gesture.cancel();
    heldIds.clear();
    fingers();
    for (const id of ids) if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
    ensemble.stop();
    ensemble.gesture(initialIntent);
    lastAccentStep = lastDubStep = -1;
    lastAccentAt = -Infinity;
    controls = { ...initialIntent };
    gesture.set(controls);
    render({ ...defaults, bpm: state.bpm, playing: false });
  }
  function cue() {
    begin();
    ensemble.cue();
  }
  function dub() {
    begin();
    ensemble.dubThrow();
  }
  const heldIds = new Set();
  function point(event) {
    const r = pad.getBoundingClientRect();
    return { x: (event.clientX - r.left) / r.width, y: (event.clientY - r.top) / r.height };
  }
  on(pad, 'pointerdown', (e) => {
    if (e.button !== 0 || !gesture.down(e.pointerId, point(e), e.timeStamp)) return;
    e.preventDefault();
    heldIds.add(e.pointerId);
    pad.focus({ preventScroll: true });
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {}
    begin();
    sendGesture(gesture.intent);
    fingers();
  });
  on(pad, 'pointermove', (e) => {
    if (!gesture.has(e.pointerId)) return;
    const samples = e.getCoalescedEvents?.() || [];
    let orbit = false;
    for (const sample of samples.length ? samples : [e])
      orbit = gesture.move(e.pointerId, point(sample), sample.timeStamp) || orbit;
    sendGesture(gesture.intent);
    fingers();
    if (orbit) dub();
  });
  function finish(e, cancel) {
    if (!gesture.has(e.pointerId)) return;
    const deliberate = gesture.up(e.pointerId, cancel);
    heldIds.delete(e.pointerId);
    fingers();
    if (deliberate) {
      if (!state.playing) begin();
      const armed = ensemble.release();
      gesture.set(state.intent);
      controls = { ...gesture.intent };
      if (!armed && state.playing) announcement('לסימן כניסה מחזיקים עד שמופיע ״שחררו לכניסה״.');
    } else {
      if (!gesture.points.length) gesture.set({ spread: 0 });
      sendGesture(gesture.intent);
    }
    if (pad.hasPointerCapture(e.pointerId)) pad.releasePointerCapture(e.pointerId);
  }
  on(pad, 'pointerup', (e) => finish(e, false));
  on(pad, 'touchend', unlockPending);
  on(pad, 'click', () => {
    if (!state.playing) begin();
  });
  on(pad, 'pointercancel', (e) => finish(e, true));
  on(pad, 'lostpointercapture', (e) => finish(e, true));
  on(pad, 'contextmenu', (e) => e.preventDefault());
  function setControl(key, value) {
    begin();
    gesture.set({ [key]: value });
    sendGesture(gesture.intent);
  }
  for (const slider of sliders)
    on(slider, 'input', () => setControl(slider.dataset.level, Number(slider.value)));
  on(pad, 'keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      stop();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) cue();
      return;
    }
    if (e.key.toLowerCase() === 'd' || e.code === 'KeyD') {
      e.preventDefault();
      if (!e.repeat) dub();
      return;
    }
    const key = {
      ArrowUp: 'energy',
      ArrowDown: 'energy',
      ArrowLeft: 'color',
      ArrowRight: 'color',
      '+': 'spread',
      '=': 'spread',
      '-': 'spread',
    }[e.key];
    if (!key) return;
    e.preventDefault();
    const sign = ['ArrowDown', 'ArrowLeft', '-'].includes(e.key) ? -1 : 1;
    setControl(key, limit(controls[key] + sign * 0.15, key === 'color' ? -1 : 0, 1));
  });
  on(shell, 'keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && (state.playing || starting)) {
      e.preventDefault();
      stop();
      announcement('התזמורת נעצרה.');
    }
  });
  on(start, 'click', () => {
    begin();
    pad.focus({ preventScroll: true });
  });
  on(stopButton, 'click', () => {
    stop();
    announcement('התזמורת נעצרה.');
  });
  on($('[data-cue]'), 'click', cue);
  on($('[data-dub-throw]'), 'click', dub);
  on($('[data-exit]'), 'click', () => {
    stop();
    ctx.go('rooms/create');
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden) stop();
  });
  on(window, 'pagehide', stop);
  render(state);
  return () => {
    stop();
    closed = true;
    abort.abort();
    style.remove();
    shell.remove();
  };
}
