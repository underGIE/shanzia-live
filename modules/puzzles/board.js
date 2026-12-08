const finals = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
export const coordinate = (row, col) => `${row},${col}`;
export const normalize = (value) => Array.from(value, (c) => finals[c] || c.toUpperCase()).join('');
export const isMark = (c) => /^['׳’]$/.test(c);

// Recommend another unsolved board from this room. Ties keep the authored board order.
export function nextPuzzle(books, completed, currentId) {
  const answerKey = (clue) => normalize(clue.answer).replace(/[^A-Zא-ת]/gu, '');
  const seen = new Set(
    books.filter((book) => completed.has(book.id)).flatMap((book) => book.clues.map(answerKey)),
  );
  let best = null;
  let bestOverlap = Infinity;
  for (const book of books) {
    if (book.id === currentId || completed.has(book.id)) continue;
    const overlap = new Set(book.clues.map(answerKey).filter((answer) => seen.has(answer))).size;
    if (overlap < bestOverlap) {
      best = book;
      bestOverlap = overlap;
    }
  }
  return best;
}

export function tokenize(text, latin) {
  const tokens = [];
  for (const letter of String(text).normalize('NFC')) {
    if (latin) {
      if (/[a-z]/i.test(letter) && letter.length === 1) tokens.push(letter.toUpperCase());
    } else if (/^[א-ת]$/.test(letter)) tokens.push(letter);
    else if (isMark(letter) && tokens.length && !tokens.at(-1).endsWith('׳'))
      tokens[tokens.length - 1] += '׳';
  }
  return tokens;
}

// First step from the clue tile, then travel along the answer. Coordinates are physical.
const arrows = {
  left: [0, -1, 0, -1],
  down: [1, 0, 1, 0],
  bentDownLeft: [1, 0, 0, -1],
  bentLeftDown: [0, -1, 1, 0],
};
export const arrowGlyph = { left: '←', down: '↓', bentDownLeft: '↲', bentLeftDown: '↴' };
export const arrowName = {
  left: 'שמאלה',
  down: 'למטה',
  bentDownLeft: 'למטה ואז שמאלה',
  bentLeftDown: 'שמאלה ואז למטה',
};

// On the small arrow tile, show the subject. The full question stays above the grid.
const opener =
  /^(?:(?:מה שם המשפחה של|מה שמו הפרטי של|מה שמה הפרטי של|מה שמו האמצעי של|מהו שם הבמה של|מהי המילה הראשונה בשם|איזו מילה משלימה את|איזו מילה פותחת את|מה שמו של|מה שמה של|על איזה|על איזו|של מי|את מי|על מה|איך|איזה|איזו|אילו|מהו|מהי|מיהו|מיהי|מי|מה|כיצד|כמה|מתי|איפה|היכן|באיזה|באיזו|לאיזה|לאיזו|מאיזה|מאיזו|למי|במי|במה|לאן|מדוע)\s+)/u;
export function clueStub(clue) {
  return clue.replace(opener, '').replace(/\?.*$/, '').split(/\s+/).slice(0, 2).join(' ');
}

export function buildBoard(puzzle, mode) {
  const cells = new Map(),
    signs = new Map();
  const latin = mode === 'crosstune';
  const entries = [...puzzle.clues];
  if (mode !== 'arrow') entries.sort((a, b) => a.num - b.num || a.dir.localeCompare(b.dir));
  const words = entries.map((clue, index) => {
    const steps = clue.arrow
      ? arrows[clue.arrow]
      : [0, 0, clue.dir === 'down' ? 1 : 0, clue.dir === 'down' ? 0 : latin ? 1 : -1];
    const [rowStart, colStart, rowStep, colStep] = steps;
    if (clue.arrow) signs.set(coordinate(clue.row, clue.col), index);
    const path = tokenize(clue.answer, latin).map((letter, i) => {
      const row = clue.row + rowStart + i * rowStep,
        col = clue.col + colStart + i * colStep;
      const key = coordinate(row, col);
      if (row < 0 || col < 0 || row >= puzzle.rows || col >= puzzle.cols)
        throw Error('Puzzle path outside board');
      const value = normalize(letter),
        cell = cells.get(key) || { row, col, solution: value, words: [] };
      if (cell.solution !== value) throw Error('Puzzle crossing disagrees');
      cell.words.push(index);
      if (!clue.arrow && !i) cell.number = clue.num;
      cells.set(key, cell);
      return key;
    });
    return {
      clue,
      path,
      label: clue.arrow
        ? `${index + 1} · ${arrowName[clue.arrow]}`
        : `${clue.num} ${clue.dir === 'down' ? 'מאונך' : 'מאוזן'}`,
    };
  });
  for (const key of signs.keys()) if (cells.has(key)) throw Error('Clue tile covers an answer');
  return { cells, signs, words, latin };
}
