import { puzzles } from './data.js';
import { earPuzzle, makeCuePlayer } from './ear.js';
import {
  arrowGlyph,
  buildBoard,
  clueStub,
  coordinate,
  isMark,
  nextPuzzle,
  normalize,
  tokenize,
} from './board.js';

const rooms = {
  crossword: {
    title: 'תשבצים קלאסיים',
    venue: 'STUDIO ONE',
    help: 'בוחרים הגדרה וממלאים בעברית. המילים המאוזנות מתקדמות שמאלה.',
  },
  arrow: {
    title: 'תשחצי רגאיי',
    venue: 'STUDIO ONE',
    help: 'לוחצים על חץ כדי לקרוא את ההגדרה. חץ מכופף נכנס למשבצת הראשונה ואז פונה לכיוון המילה.',
  },
  crosstune: {
    title: 'תשבצי שירים',
    venue: 'SKATELAND',
    help: 'מזהים שירים ומקלידים באנגלית, בלי רווחים. המילים המאוזנות מתקדמות ימינה.',
  },
};
const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};

export function mountPuzzles(root, ctx, mode = 'crossword') {
  const room = rooms[mode];
  const books = mode === 'crosstune' ? [...puzzles.crosstune, earPuzzle] : puzzles[mode];
  if (!room || !books) throw Error('Unknown puzzle room');
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./puzzles.css', import.meta.url).href;
  document.head.append(style);
  const panel = element('section');
  panel.className = 'pz-room';
  panel.dir = 'rtl';
  panel.lang = 'he';
  root.replaceChildren(panel);
  panel.innerHTML = `<header class="pz-header"><div><span class="pz-venue" lang="en"></span><h1></h1></div><button type="button" data-exit>חזרה למפה</button></header>
    <div class="pz-library"><label>בחירת לוח<select data-book></select></label><button type="button" data-next-book></button><span data-series></span></div>
    <div class="pz-ear-entry" hidden><span>חידת שמיעה מקורית · 8 צלילים</span><button type="button" data-ear>♪ מהאוזן</button></div>
    <div class="pz-layout"><div class="pz-play"><div class="pz-clue" aria-live="polite" aria-atomic="true"><div><strong data-number></strong><small data-count></small></div><p data-prompt></p></div>
      <div class="pz-audio" hidden><button type="button" data-play>▶ השמעת הצליל</button><details><summary>תיאור הצליל</summary><p data-description></p></details></div>
      <div class="pz-scroll" data-scroll><div class="pz-board" dir="ltr" role="group" aria-label="לוח החידה"></div></div>
      <div class="pz-boardtools"><span data-progress></span><button type="button" data-zoom aria-pressed="false">הגדלת לוח</button></div></div>
      <div class="pz-tools"><p data-help></p><label>הגדרה<select data-word></select></label>
       <div class="pz-row"><button type="button" data-prev>הקודמת</button><button type="button" data-next>הבאה</button><button type="button" data-turn>החלפת כיוון</button></div>
       <div class="pz-actions"><button type="button" data-check>בדיקת המילה</button><button type="button" data-reveal>גילוי מילה</button></div>
       <div class="pz-confirm" hidden><p>להציג את התשובה להגדרה שבחרת?</p><button type="button" data-yes>כן, להציג</button><button type="button" data-no>להמשיך לפתור</button></div>
       <div class="pz-live" role="status" aria-live="polite"></div>
       <div class="pz-music" hidden><button type="button" data-language></button><details data-track-box><summary>רמז והאזנה לשיר</summary><bdi data-artist></bdi><a data-track target="_blank" rel="noopener noreferrer">פתיחת השיר ב־Apple Music ↗</a><small data-disclosure>עמוד השיר מציג את שמו.</small></details></div>
       <details class="pz-keys"><summary></summary><div></div></details></div></div>
    <footer class="pz-credit"><a data-sources target="_blank" rel="noopener">מקורות וקרדיטים לחידות ↗</a></footer>`;
  const $ = (selector) => panel.querySelector(selector);
  $('[data-sources]').href = new URL('./sources.html', import.meta.url).href;
  $('h1').textContent = room.title;
  $('.pz-venue').textContent = room.venue;
  $('[data-help]').textContent = room.help;
  $('[data-exit]').onclick = () => ctx.go('map');
  const chooser = $('[data-book]'),
    clueChooser = $('[data-word]'),
    grid = $('.pz-board'),
    live = $('.pz-live');
  $('.pz-music').hidden = mode !== 'crosstune';
  $('.pz-keys summary').textContent = mode === 'crosstune' ? 'מקלדת אנגלית על המסך' : 'מקלדת עברית על המסך';
  const prefix = `puzzles.v1.${mode}.`;
  let storageOK = true;
  function read(key) {
    try {
      return JSON.parse(ctx.store.getItem(prefix + key));
    } catch {
      return null;
    }
  }
  function write(key, value) {
    try {
      ctx.store.setItem(prefix + key, JSON.stringify(value));
    } catch {
      storageOK = false;
    }
  }
  let puzzle, board, words, selected, active, lastTyped, values, inputs, signs, checked, won;
  let english = false,
    enlarged = false,
    playing = false,
    mounted = true;
  const cuePlayer = makeCuePlayer((state) => {
    playing = state;
    $('[data-play]').setAttribute('aria-pressed', String(state));
    $('[data-play]').textContent = state ? '■ עצירה' : '▶ השמעת הצליל';
  });
  const onHidden = () => {
    if (document.hidden) cuePlayer.stop();
  };
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('pagehide', cuePlayer.stop);
  $('[data-ear]').onclick = () => load('ear');
  $('[data-play]').onclick = async () => {
    if (playing) {
      cuePlayer.stop();
      return;
    }
    const old = words[selected];
    const started = await cuePlayer.play(old.clue.answer);
    if (!started && mounted && words[selected] === old && !document.hidden)
      announce('השמע אינו זמין. אפשר לפתוח את תיאור הצליל ולפתור בעזרתו.');
  };
  const done = new Set(books.filter((book) => read(book.id)?.won === true).map((book) => book.id));
  books.forEach((book) => chooser.add(new Option(book.title, book.id)));
  function showLibrary() {
    books.forEach((book, i) => {
      chooser.options[i].textContent = book.title + (done.has(book.id) ? ' ✓' : '');
    });
    $('[data-series]').textContent = `${done.size} מתוך ${books.length} לוחות פתורים`;
    const next = nextPuzzle(books, done, puzzle.id);
    const button = $('[data-next-book]');
    button.hidden = !next;
    if (next) {
      button.textContent = `הלוח הבא · ${next.title}`;
      button.title = 'לוח שטרם נפתר ובו כמה שפחות תשובות מהלוחות שכבר פתרת כאן';
      button.onclick = () => {
        load(next.id);
        chooser.focus({ preventScroll: true });
      };
    }
  }
  const matches = (k) => normalize(values[k] || '') === board.cells.get(k).solution;
  function persist() {
    write(puzzle.id, { values, selected, active, won });
  }
  function wordComplete(index) {
    return words[index].path.every(matches);
  }
  function announce(value) {
    live.textContent = value;
  }
  function paint() {
    const word = words[selected],
      c = word.clue;
    $('[data-number]').textContent = word.label;
    $('[data-count]').textContent = `${word.path.length} אותיות`;
    const prompt = $('[data-prompt]');
    prompt.dir = english ? 'ltr' : 'rtl';
    prompt.lang = english ? 'en' : 'he';
    prompt.textContent = english ? c.en : c.clue;
    clueChooser.value = String(selected);
    const turn = $('[data-turn]');
    turn.disabled = board.cells.get(active).words.length < 2;
    if (board.latin) {
      const ear = puzzle.id === 'ear';
      $('.pz-audio').hidden = !ear;
      $('.pz-ear-entry').hidden = ear;
      $('[data-track-box]').hidden = ear;
      if (ear) $('[data-description]').textContent = c.description;
      $('[data-language]').textContent = english ? 'הגדרה בעברית' : 'הגדרה באנגלית';
      if (!ear) {
        $('[data-artist]').textContent = c.artist;
        $('[data-track]').href = `https://music.apple.com/us/song/${c.trackId}`;
        $('[data-track-box] summary').textContent = wordComplete(selected)
          ? `השיר שזיהית · ${c.title}`
          : 'רמז והאזנה לשיר';
        $('[data-disclosure]').hidden = wordComplete(selected);
      }
    }
    for (const [key, input] of inputs) {
      const val = values[key] || '',
        here = key === active;
      if (input.value !== val) input.value = val;
      input.tabIndex = here ? 0 : -1;
      input.readOnly = won;
      const tile = input.parentElement;
      tile.classList.toggle('pz-inword', word.path.includes(key));
      tile.classList.toggle('pz-active', here);
      tile.classList.toggle('pz-wrong', checked.has(key));
      input.setAttribute('aria-invalid', String(checked.has(key)));
      const cell = board.cells.get(key);
      input.setAttribute(
        'aria-label',
        `שורה ${cell.row + 1}, עמודה ${cell.col + 1} משמאל${here ? `, ${word.label}, אות ${word.path.indexOf(key) + 1} מתוך ${word.path.length}` : ''}`,
      );
    }
    for (const [index, button] of signs) button.classList.toggle('pz-sign-active', index === selected);
    const finished = words.filter((_, i) => wordComplete(i)).length;
    $('[data-progress]').textContent =
      `${finished} מתוך ${words.length} מילים${storageOK ? '' : ' · השמירה אינה זמינה'}`;
    $('[data-reveal]').disabled = wordComplete(selected);
  }
  function scrollToActive() {
    if (!enlarged) return;
    const box = $('[data-scroll]'),
      cell = inputs.get(active).getBoundingClientRect(),
      r = box.getBoundingClientRect();
    if (cell.left < r.left) box.scrollLeft -= r.left - cell.left + 6;
    if (cell.right > r.right) box.scrollLeft += cell.right - r.right + 6;
  }
  function move(key, index, focus = false) {
    const cell = board.cells.get(key);
    if (!cell) return;
    if (index == null) index = cell.words.includes(selected) ? selected : cell.words[0];
    if (index !== selected) {
      cuePlayer.stop();
      $('.pz-audio details').open = false;
      $('[data-track-box]').open = false;
      $('.pz-confirm').hidden = true;
    }
    selected = index;
    active = key;
    paint();
    scrollToActive();
    if (focus) {
      const input = inputs.get(key);
      input.focus({ preventScroll: true });
      input.select();
    }
  }
  function choose(index, focus = false) {
    const path = words[index].path;
    lastTyped = null;
    announce('');
    move(path.find((k) => !values[k]) || path[0], index, focus);
    persist();
  }
  function finish() {
    if (won || !Array.from(board.cells.keys()).every(matches)) return;
    ctx.award(`puzzle:${mode}:${puzzle.id}`, 100, puzzle.title);
    won = true;
    done.add(puzzle.id);
    persist();
    paint();
    showLibrary();
    announce(`פתרת את ״${puzzle.title}״! אפשר לבחור לוח נוסף.`);
  }
  function enter(text, key, focus = true) {
    if (won) return;
    const path = words[selected].path;
    let index = path.indexOf(key);
    if (index < 0) return;
    const initialMark = !board.latin && isMark(text[0]);
    if (initialMark) {
      const previous =
        lastTyped && path.includes(lastTyped) ? lastTyped : values[key] ? key : path[index - 1];
      if (previous && values[previous] && !values[previous].endsWith('׳')) {
        values[previous] += '׳';
        checked.delete(previous);
      }
    }
    const units = tokenize(text, board.latin);
    if (!units.length && !initialMark) {
      announce(board.latin ? 'ממלאים באותיות באנגלית.' : 'ממלאים באותיות עבריות.');
      paint();
      return;
    }
    for (const token of units) {
      if (index >= path.length) break;
      lastTyped = path[index++];
      values[lastTyped] = token;
      checked.delete(lastTyped);
    }
    announce('');
    active = path[Math.min(index, path.length - 1)];
    persist();
    move(active, selected, focus);
    finish();
  }
  function erase(key, focus = true) {
    if (won) return;
    const path = words[selected].path,
      at = !values[key] && path.indexOf(key) > 0 ? path[path.indexOf(key) - 1] : key;
    delete values[at];
    checked.delete(at);
    lastTyped = null;
    announce('');
    move(at, selected, focus);
    persist();
  }
  function createCell(key, cell) {
    const tile = element('div');
    tile.className = 'pz-cell';
    if (cell.number) {
      const num = element('small', cell.number);
      num.setAttribute('aria-hidden', 'true');
      tile.append(num);
    }
    const input = element('input');
    input.type = 'text';
    input.lang = board.latin ? 'en' : 'he';
    input.dir = board.latin ? 'ltr' : 'rtl';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', board.latin ? 'characters' : 'off');
    input.setAttribute('autocorrect', 'off');
    tile.append(input);
    inputs.set(key, input);
    input.onfocus = () => {
      if (active !== key) {
        lastTyped = null;
        move(key, null);
      }
      input.select();
    };
    input.onclick = () => {
      lastTyped = null;
      input.select();
    };
    input.onkeydown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const offsets = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
      if (offsets[e.key]) {
        e.preventDefault();
        lastTyped = null;
        const [dr, dc] = offsets[e.key];
        move(coordinate(cell.row + dr, cell.col + dc), null, true);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        erase(key);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        choose((selected + 1) % words.length, true);
      }
    };
    input.onpaste = (e) => {
      const text = e.clipboardData?.getData('text/plain');
      if (text) {
        e.preventDefault();
        enter(text, key);
      }
    };
    input.onbeforeinput = (e) => {
      if (!e.cancelable || e.isComposing) return;
      if (e.inputType.startsWith('delete')) {
        e.preventDefault();
        erase(key);
      } else if (e.inputType.startsWith('insert') && e.data != null) {
        e.preventDefault();
        enter(e.data, key);
      }
    };
    input.oninput = (e) => {
      if (e.isComposing) return;
      if ((e.inputType || '').startsWith('delete')) erase(key);
      else enter(e.data || input.value, key);
    };
    return tile;
  }
  function load(id) {
    cuePlayer.stop();
    $('.pz-audio').hidden = true;
    $('.pz-audio details').open = false;
    puzzle = books.find((b) => String(b.id) === String(id)) || books[0];
    chooser.value = String(puzzle.id);
    write('last', puzzle.id);
    $('[data-help]').textContent =
      puzzle.id === 'ear'
        ? 'מקשיבים לצליל וממלאים את המונח באנגלית. הצלילים נוצרים כאן בדפדפן. אפשר גם לפתוח תיאור כתוב.'
        : room.help;
    board = buildBoard(puzzle, mode);
    words = board.words;
    inputs = new Map();
    signs = new Map();
    checked = new Set();
    values = Object.create(null);
    lastTyped = null;
    const old = read(puzzle.id);
    for (const key of board.cells.keys()) {
      const v = old?.values?.[key];
      if (typeof v === 'string' && (board.latin ? /^[A-Z]$/ : /^[א-ת]׳?$/).test(v)) values[key] = v;
    }
    selected = Number.isInteger(old?.selected) && words[old.selected] ? old.selected : 0;
    active = words[selected].path.includes(old?.active) ? old.active : words[selected].path[0];
    won = old?.won === true && Array.from(board.cells.keys()).every(matches);
    grid.replaceChildren();
    grid.style.setProperty('--pz-cols', puzzle.cols);
    grid.dataset.mode = mode;
    clueChooser.replaceChildren(...words.map((w, i) => new Option(`${w.label} · ${w.clue.clue}`, i)));
    for (let r = 0; r < puzzle.rows; r++)
      for (let c = 0; c < puzzle.cols; c++) {
        const key = coordinate(r, c),
          cell = board.cells.get(key);
        if (cell) {
          grid.append(createCell(key, cell));
          continue;
        }
        if (board.signs.has(key)) {
          const i = board.signs.get(key),
            word = words[i],
            button = element('button');
          button.type = 'button';
          button.className = 'pz-sign';
          button.title = word.clue.clue;
          button.setAttribute('aria-label', `הגדרה ${word.label}. ${word.clue.clue}`);
          const num = element('small', String(i + 1)),
            arrow = element('b', arrowGlyph[word.clue.arrow]);
          arrow.dir = 'ltr';
          button.dataset.arrow = word.clue.arrow;
          const stub = element('span', clueStub(word.clue.clue));
          stub.dir = 'rtl';
          button.append(num, stub, arrow);
          button.onclick = () => choose(i);
          signs.set(i, button);
          grid.append(button);
        } else {
          const empty = element('span');
          empty.className = 'pz-block';
          empty.setAttribute('aria-hidden', 'true');
          grid.append(empty);
        }
      }
    $('.pz-confirm').hidden = true;
    $('[data-track-box]').open = false;
    announce(won ? 'הלוח הזה פתור. אפשר לבחור לוח נוסף.' : '');
    if (won) done.add(puzzle.id);
    persist();
    paint();
    showLibrary();
    finish();
  }
  chooser.onchange = () => load(chooser.value);
  clueChooser.onchange = () => choose(Number(clueChooser.value));
  $('[data-prev]').onclick = () => choose((selected + words.length - 1) % words.length);
  $('[data-next]').onclick = () => choose((selected + 1) % words.length);
  $('[data-turn]').onclick = () => {
    const other = board.cells.get(active).words.find((i) => i !== selected);
    if (other != null) {
      lastTyped = null;
      announce('');
      move(active, other, true);
      persist();
    }
  };
  $('[data-language]').onclick = () => {
    english = !english;
    paint();
  };
  $('[data-zoom]').onclick = () => {
    enlarged = !enlarged;
    grid.classList.toggle('pz-zoomed', enlarged);
    $('[data-zoom]').textContent = enlarged ? 'התאמה למסך' : 'הגדלת לוח';
    $('[data-zoom]').setAttribute('aria-pressed', String(enlarged));
    scrollToActive();
  };
  $('[data-check]').onclick = () => {
    const path = words[selected].path;
    checked = new Set(path.filter((k) => values[k] && !matches(k)));
    const empty = path.filter((k) => !values[k]);
    announce(
      checked.size
        ? `יש לתקן ${checked.size} משבצות בהגדרה הזאת.`
        : empty.length
          ? `נותרו ${empty.length} משבצות ריקות בהגדרה.`
          : 'המילה נכונה!',
    );
    lastTyped = null;
    move(checked.values().next().value || empty[0] || active, selected);
  };
  $('[data-reveal]').onclick = () => {
    $('.pz-confirm').hidden = false;
    $('[data-no]').focus();
  };
  $('[data-no]').onclick = () => {
    $('.pz-confirm').hidden = true;
    $('[data-reveal]').focus();
  };
  $('[data-yes]').onclick = () => {
    const w = words[selected];
    tokenize(w.clue.answer, board.latin).forEach((v, i) => {
      values[w.path[i]] = v;
      checked.delete(w.path[i]);
    });
    $('.pz-confirm').hidden = true;
    lastTyped = null;
    announce(`התשובה היא ${w.clue.answer}`);
    persist();
    paint();
    finish();
  };
  const keys = $('.pz-keys div');
  for (const char of [
    ...(mode === 'crosstune' ? 'QWERTYUIOPASDFGHJKLZXCVBNM' : 'אבגדהוזחטיכלמנסעפצקרשתךםןףץ׳'),
    'מחיקה',
  ]) {
    const button = element('button', char);
    button.type = 'button';
    button.onclick = () => (char === 'מחיקה' ? erase(active, false) : enter(char, active, false));
    keys.append(button);
  }
  load(read('last'));
  return () => {
    mounted = false;
    cuePlayer.stop();
    document.removeEventListener('visibilitychange', onHidden);
    window.removeEventListener('pagehide', cuePlayer.stop);
    panel.remove();
    style.remove();
  };
}
