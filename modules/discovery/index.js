import { asset, escape, safeRead } from '../../shared.js';
import { makeTransport } from '../music/engine.js';
import { tracks } from '../music/score.js';
import { bookmarkKey, catalog, editionAt, preview, loadBookmarks } from './catalog.js';

const editionKey = 'discovery.position.v1.';
const icons = { play: '▶', stop: '■', add: '＋', saved: '✓' };
let photoTask;
function photographs() {
  if (!photoTask)
    photoTask = fetch(new URL('../world/gallery.json', import.meta.url))
      .then((response) => {
        if (!response.ok) throw Error('טעינת תצלומים נכשלה');
        return response.json();
      })
      .then((rows) => new Map(rows.map((photo) => [photo.id, photo])))
      .catch((error) => {
        photoTask = null;
        throw error;
      });
  return photoTask;
}

function tab(id, text, selected) {
  const route = id === 'week' ? 'discover' : 'discover/' + id;
  return (
    '<a href="#' +
    route +
    '" data-route="' +
    route +
    '"' +
    (selected === id ? ' aria-current="page"' : '') +
    '>' +
    text +
    '</a>'
  );
}
function link(url, text) {
  return '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' + escape(text) + ' ↗</a>';
}

function slide(card, photo, number, length, saved) {
  const clip = preview(card);
  const credit = photo
    ? '<p><strong>התצלום</strong> ' +
      escape(photo.title) +
      ', ' +
      escape((photo.place === '—' ? '' : photo.place + ', ') + photo.year) +
      '. צילום ' +
      escape(photo.credit) +
      '. מוצג בחיתוך. ' +
      link(photo.sourceUrl, 'עמוד התצלום') +
      ' · ' +
      link(photo.licenseUrl, photo.license) +
      '</p>'
    : '';
  const photoArt = photo
    ? '<img alt="' +
      escape(photo.title) +
      '" loading="' +
      (number === 0 ? 'eager' : 'lazy') +
      '" decoding="async" src="' +
      asset('modules/world/photographs/' + card.photo + '.jpg') +
      '" style="object-position:' +
      card.position +
      '">'
    : '';
  const story = card.story;
  return (
    '<article class="ds-card" style="--ds-accent:' +
    card.sleeve +
    '" aria-roledescription="כרטיס" aria-label="' +
    (number + 1) +
    ' מתוך ' +
    length +
    ', ' +
    escape(card.title) +
    '" data-id="' +
    card.id +
    '">' +
    '<div class="ds-art">' +
    photoArt +
    '<div class="ds-phototint"></div>' +
    '<div class="ds-cover-type"><div class="ds-cover-top">' +
    (photo
      ? '<span class="ds-byline">צילום · <bdi>' + escape(photo.credit) + '</bdi></span>'
      : '<span></span>') +
    '<span class="ds-bpm" dir="ltr">' +
    card.bpm +
    ' BPM</span></div>' +
    '<div class="ds-cover-name"><span>קטע מקורי של Shanzia</span><h2 lang="en" dir="ltr">' +
    escape(card.title) +
    '</h2></div></div></div>' +
    '<div class="ds-caption"><div class="ds-listen-head"><h3>' +
    escape(card.headline) +
    '</h3>' +
    '<button type="button" class="ds-save" data-save aria-pressed="' +
    saved +
    '" aria-label="' +
    (saved ? 'הסרה מהשמורים' : 'שמירת הקטע') +
    '">' +
    '<span aria-hidden="true">' +
    (saved ? icons.saved : icons.add) +
    '</span> <span data-save-label>' +
    (saved ? 'שמור' : 'שמירה') +
    '</span></button></div>' +
    '<p class="ds-note">' +
    escape(card.note) +
    '</p>' +
    '<div class="ds-listen"><button type="button" class="ds-play" data-play aria-pressed="false"><span class="ds-symbol" aria-hidden="true">' +
    icons.play +
    '</span> <span data-play-label>השמעת טעימה</span></button><span class="ds-time" dir="ltr" aria-label="משך הטעימה">0:' +
    String(clip.seconds).padStart(2, '0') +
    '</span><div class="ds-meter" dir="ltr" aria-hidden="true"><i></i></div></div>' +
    '<div class="ds-lanes" aria-label="כלי הנגינה בטעימה">' +
    tracks
      .map((t) => '<span data-lane="' + t.id + '"><i aria-hidden="true"></i>' + escape(t.label) + '</span>')
      .join('') +
    '</div>' +
    '<div class="ds-actions"><a class="ds-stage" href="#stage/' +
    card.id +
    '" data-route="stage/' +
    card.id +
    '">ליצור גרסה משלי ←</a>' +
    '<a href="#jukebox/' +
    card.id +
    '" data-route="jukebox/' +
    card.id +
    '">לעיבוד המלא</a></div>' +
    '<details class="ds-story"><summary>מאחורי הקטע והצילום</summary><h4>' +
    escape(story.title) +
    '</h4><p>' +
    escape(story.text) +
    ' ' +
    link(story.url, story.source) +
    '</p>' +
    (story.route
      ? '<a class="ds-film" href="#' +
        story.route +
        '" data-route="' +
        story.route +
        '">' +
        story.link +
        ' ←</a>'
      : '') +
    '<p><strong>מוזיקה והדרכת האזנה</strong> Shanzia. הטעימה מנגנת את ארבע התיבות הראשונות של עיבוד הבית.</p>' +
    credit +
    '</details></div></article>'
  );
}

export async function mountDiscovery(root, ctx, route = 'discover') {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./discovery.css', import.meta.url);
  const styled = new Promise((resolve) => {
    style.onload = resolve;
    style.onerror = resolve;
  });
  document.head.append(style);
  const shell = document.createElement('section');
  shell.className = 'ds-room';
  shell.dir = 'rtl';
  shell.lang = 'he';
  const [photos] = await Promise.all([photographs().catch(() => new Map()), styled]);
  root.replaceChildren(shell);
  const entry = String(route).split('/')[1] || '';
  const edition = editionAt();
  const requested = catalog.find((c) => c.id === entry);
  const filter =
    entry === 'saved'
      ? 'saved'
      : entry === 'all' || (requested && !edition.ids.includes(requested.id))
        ? 'all'
        : 'week';
  const positionKey = editionKey + (filter === 'week' ? edition.ids[0] : filter);
  let bookmarks = loadBookmarks(ctx.store);
  let list;
  let current = 0;
  let disposed = false;
  let scrollTimer = 0;
  let playingCard = null;
  let playback = null;
  let requestId = 0;
  let resizing = false;
  const events = new AbortController();
  const on = (target, name, fn, options = {}) =>
    target.addEventListener(name, fn, { ...options, signal: events.signal });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (selector) => shell.querySelector(selector);
  const currentNode = () => $('[data-rail]')?.children[current];
  const say = (message) => {
    $('[data-status]').textContent = message;
  };
  function stop() {
    ++requestId;
    const p = playback;
    playback = null;
    const card = playingCard;
    playingCard = null;
    if (card) {
      card.classList.remove('ds-playing');
      card.querySelectorAll('.ds-lit').forEach((lamp) => lamp.classList.remove('ds-lit'));
      card.querySelector('[data-play]').setAttribute('aria-pressed', 'false');
      card.querySelector('.ds-symbol').textContent = icons.play;
      card.querySelector('[data-play-label]').textContent = 'השמעת טעימה';
      card.querySelector('.ds-meter i').style.transform = 'scaleX(0)';
    }
    p?.stop();
  }
  async function togglePlay() {
    const card = currentNode();
    if (!card || !list[current]) return;
    if (playingCard === card) {
      stop();
      return;
    }
    stop();
    const token = ++requestId;
    const clip = preview(list[current]);
    playingCard = card;
    const button = card.querySelector('[data-play]');
    const progress = card.querySelector('.ds-meter i');
    const lamps = Array.from(card.querySelectorAll('[data-lane]'));
    const transport = makeTransport(
      () => clip.song,
      (tick) => {
        if (requestId !== token || disposed) return;
        progress.style.transform = 'scaleX(' + (tick.step + 1) / clip.steps + ')';
        const barStart = Math.floor(tick.step / 16) * 16;
        for (const lamp of lamps) {
          if (reduced.matches) {
            // Show the instrumentation heard this bar without flashing individual hits.
            if (tick.step === barStart) lamp.classList.remove('ds-lit');
            if (tick.hits.includes(lamp.dataset.lane)) lamp.classList.add('ds-lit');
          } else {
            lamp.classList.toggle('ds-lit', tick.hits.includes(lamp.dataset.lane));
          }
        }
      },
      (reason) => {
        if (requestId !== token || disposed) return;
        stop();
        if (reason === 'finished') say('הטעימה הסתיימה.');
        if (reason === 'error') say('השמע לא נפתח. אפשר לנסות שוב בלחיצה על השמעת טעימה.');
      },
    );
    playback = transport;
    card.querySelector('[data-play-label]').textContent = 'פותח שמע…';
    try {
      await transport.start(false, clip.steps);
      if (requestId !== token || disposed || !transport.playing) return;
      card.classList.add('ds-playing');
      button.setAttribute('aria-pressed', 'true');
      card.querySelector('.ds-symbol').textContent = icons.stop;
      card.querySelector('[data-play-label]').textContent = 'עצירה';
    } catch {
      if (requestId === token && !disposed && currentNode() === card) {
        stop();
        say('השמע לא נפתח. אפשר לנסות שוב בלחיצה על השמעת טעימה.');
      }
    }
  }
  function markSaved(button, saved) {
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', saved ? 'הסרה מהשמורים' : 'שמירת הקטע');
    button.firstElementChild.textContent = saved ? icons.saved : icons.add;
    button.querySelector('[data-save-label]').textContent = saved ? 'שמור' : 'שמירה';
  }
  function toggleSaved(button) {
    const cut = list[current];
    if (!cut) return;
    const existing = loadBookmarks(ctx.store);
    const saved = !existing.includes(cut.id);
    const next = saved ? [cut.id, ...existing] : existing.filter((id) => id !== cut.id);
    try {
      ctx.store.setItem(bookmarkKey, JSON.stringify(next));
    } catch {
      say('הדפדפן לא הצליח לשמור את השינוי.');
      return;
    }
    bookmarks = next;
    if (filter === 'saved') {
      stop();
      const nextId = list[current + 1]?.id || list[current - 1]?.id;
      render(nextId);
      (currentNode()?.querySelector('[data-save]') || $('[data-empty]')).focus({ preventScroll: true });
    } else {
      markSaved(button, saved);
      $('[data-saved-count]').textContent = String(next.length);
    }
    say(saved ? 'הקטע נוסף לשמורים שלך.' : 'הקטע הוסר מהשמורים.');
  }
  function present(index) {
    if (!list[index]) return;
    if (index !== current) {
      const old = currentNode();
      if (old?.contains(document.activeElement)) $('[data-rail]').focus({ preventScroll: true });
      old?.querySelector('details')?.removeAttribute('open');
      stop();
    }
    current = index;
    for (const [i, node] of Array.from($('[data-rail]').children).entries()) {
      node.inert = i !== index;
      node.setAttribute('aria-hidden', String(i !== index));
    }
    $('[data-prev]').disabled = index === 0;
    $('[data-next]').disabled = index === list.length - 1;
    $('[data-count]').textContent = index + 1 + ' / ' + list.length;
    $('[data-active-title]').textContent = list[index].title;
    try {
      ctx.store.setItem(positionKey, JSON.stringify(list[index].id));
    } catch {}
  }
  function snap(index, behavior) {
    if (!list[index]) return;
    const rail = $('[data-rail]'),
      node = rail.children[index];
    const gap = node.getBoundingClientRect().right - rail.getBoundingClientRect().right;
    rail.scrollTo({ left: rail.scrollLeft + gap, behavior });
  }
  function slideTo(index, smooth = true) {
    if (!list[index]) return;
    present(index);
    snap(index, smooth && !reduced.matches ? 'smooth' : 'instant');
  }
  function settle() {
    if (disposed || resizing || !list.length) return;
    const rail = $('[data-rail]');
    const center = rail.getBoundingClientRect().left + rail.clientWidth / 2;
    let best = 0,
      distance = Infinity;
    for (const [i, node] of Array.from(rail.children).entries()) {
      const box = node.getBoundingClientRect();
      const gap = Math.abs(center - (box.left + box.width / 2));
      if (gap < distance) {
        best = i;
        distance = gap;
      }
    }
    present(best);
  }
  function render(id) {
    const ids = filter === 'week' ? edition.ids : filter === 'saved' ? bookmarks : catalog.map((c) => c.id);
    list = ids.map((id) => catalog.find((c) => c.id === id));
    const index = Math.max(
      0,
      list.findIndex((c) => c.id === id),
    );
    shell.innerHTML =
      '<header class="ds-header"><div><p class="ds-kicker" lang="en" dir="ltr">SHANZIA SELECTS</p><h1>תגליות</h1></div>' +
      '<a href="#intro" data-route="intro">סרט הפתיחה</a></header><nav class="ds-filters" aria-label="בחירת מדף">' +
      tab('week', 'השבוע', filter) +
      tab('all', 'כל הקטעים', filter) +
      tab('saved', 'שמורים <b data-saved-count>' + bookmarks.length + '</b>', filter) +
      '</nav><div class="ds-shelf"><h2>' +
      (filter === 'week' ? edition.title : filter === 'all' ? 'קטעי הבית' : 'השמורים שלי') +
      '</h2><span>' +
      (filter === 'week' ? 'מהדורה שבועית' : 'Shanzia') +
      '</span></div>' +
      '<p data-status class="ds-status" role="status"></p>' +
      (list.length
        ? '<div class="ds-controls"><div class="ds-page"><bdi dir="ltr" data-count></bdi><span class="ds-access" aria-live="polite" data-active-title></span></div>' +
          '<div><button type="button" data-prev aria-label="הקטע הקודם">→ הקודם</button><button type="button" data-next aria-label="הקטע הבא">הבא ←</button></div></div>' +
          '<div class="ds-rail" dir="rtl" data-rail tabindex="0" role="region" aria-roledescription="קרוסלה" aria-label="קטעים, אפשר לדפדף עם החצים במקלדת">' +
          list
            .map((cut, i) => slide(cut, photos.get(cut.photo), i, list.length, bookmarks.includes(cut.id)))
            .join('') +
          '</div>'
        : '<div class="ds-empty"><h3>עוד אין קטעים שמורים</h3><p>לחיצה על ״שמירה״ ליד קטע תוסיף אותו לכאן, גם לביקור הבא.</p>' +
          '<a href="#discover" data-route="discover" data-empty>למהדורת השבוע ←</a></div>');
    if (!list.length) return;
    current = index;
    const rail = $('[data-rail]');
    rail.addEventListener(
      'scroll',
      () => {
        // Crossing into another record should silence the old one immediately, including during a drag.
        const box = currentNode()?.getBoundingClientRect(),
          edge = rail.getBoundingClientRect().right;
        if (playingCard && box && Math.abs(box.right - edge) > 8) stop();
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(settle, 110);
      },
      { passive: true },
    );
    slideTo(index, false);
  }
  function keydown(event) {
    if (
      event.target.closest('input,textarea,select,summary,details') ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey
    )
      return;
    const next = { ArrowLeft: current + 1, ArrowRight: current - 1, Home: 0, End: list.length - 1 }[
      event.key
    ];
    if (next === undefined || !list[next]) return;
    event.preventDefault();
    slideTo(next);
  }
  on(shell, 'keydown', keydown);
  on(shell, 'click', (event) => {
    const target = event.target.closest('button,a');
    if (!target || target.disabled) return;
    if (target.dataset.route) {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      stop();
      ctx.go(target.dataset.route);
      return;
    }
    if (target.hasAttribute('data-prev')) slideTo(current - 1);
    if (target.hasAttribute('data-next')) slideTo(current + 1);
    if (target.hasAttribute('data-play')) void togglePlay();
    if (target.hasAttribute('data-save')) toggleSaved(target);
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden) stop();
  });
  on(window, 'pagehide', stop);
  on(window, 'resize', () => {
    if (!list?.length) return;
    resizing = true;
    clearTimeout(scrollTimer);
    snap(current, 'instant');
    scrollTimer = setTimeout(() => {
      resizing = false;
      settle();
    }, 100);
  });
  render(requested?.id || safeRead(ctx.store, positionKey, ''));
  return () => {
    disposed = true;
    events.abort();
    clearTimeout(scrollTimer);
    stop();
    shell.remove();
    style.remove();
  };
}
