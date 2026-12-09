import { cuts, makeSong } from '../music/score.js';

const notes = {
  needle: [
    'reggae_vinyl_records',
    'הפעימה השלישית',
    'בתיבה הראשונה הגיטרה מקצרת את האקורד בין הפעימות. ספרו עד שלוש וחכו למכה המשותפת של תוף הבס והרִים.',
    'right center',
  ],
  alley: [
    'studio_one_sign',
    'האורגן נכנס בין הצלילים',
    'הקלידים פורטים צליל קצר אחרי כל פעימה. נסו לעקוב אחריהם גם כשהבס מושך את האוזן לכיוון אחר.',
    'center 43%',
  ],
  roof: [
    'i_threes_dublin_1980',
    'הליכה על הגג',
    'הבס מקבל שש כניסות בתיבה. אחרי הפתיחה הוא עובר בין תווים, בזמן שהגיטרה מחזיקה את האוף־ביט.',
    'center 33%',
  ],
  lantern: [
    'notting_hill_2007',
    'ארבע על הרצפה',
    'תוף הבס נוחת על כל אחת מארבע הפעימות. ספרו אותן, ואז הקשיבו למכות הגיטרה הקצרות שביניהן.',
    'center 48%',
  ],
  harbour: [
    'aba_shanti_leicester_2013',
    'מרווח בין המכות',
    'הפתיחה משאירה את הגיטרה בחוץ. הבס מטפס ויורד, והקלידים עונים לו בשני אקורדים קצרים בכל תיבה.',
    'center 45%',
  ],
  copper: [
    'mastering_lathe',
    'שני חיתוכים',
    'הגיטרה מכה פעמיים ברצף בתחילת התיבה. הקשיבו להבדל בין המכה החוזרת לבין הרווח שבא אחריה.',
    'center 50%',
  ],
  orchard: [
    'black_art_vinyl',
    'הצל שנשאר',
    'בתיבה השלישית הגיטרה מפנה מקום לבס ולקלידים. נסו לשיר את קו הבס מעל סוף הפתיחה.',
    'center 46%',
  ],
  lilac: [
    'culture_yard_trenchtown',
    'קצת אחרי הזמן',
    'התווים הקצרים שבין הפעימות מתעכבים מעט. אפשר לשמוע איך הקלידים נשענים אחורה גם כשהדופק נשאר יציב.',
    'center 46%',
  ],
  canal: [
    'sound_system_setup',
    'מכה שמקדימה את החזרה',
    'שימו לב לתוף הבס רגע לפני תחילת התיבה הבאה. המכה הנוספת מושכת את הגוף קדימה.',
    'center 46%',
  ],
  silver: [
    'coxsone_dodd_corner',
    'תשובה מנשיפה',
    'אחרי תיבת הפתיחה נכנסים כלי הנשיפה בשלוש התפרצויות קצרות. אפשר לזמזם את האחרונה ולשמוע איך היא משתנה בתיבה הבאה.',
    'center 42%',
  ],
  ember: [
    'yellowman_bersenbruck_2007',
    'מהמכה הראשונה',
    'הפזמון פותח את הקטע עם כל ששת הכלים. אחרי שתי תיבות הבס וכלי הנשיפה מפנים מקום לתופים, לגיטרה ולהקשה.',
    'center 40%',
  ],
  last: [
    'peter_tosh_robbie_1978',
    'האור האחרון',
    'בפתיחה האיטית התוף מדגיש את הפעימה השלישית. הקשיבו למרווח בין הנגינה בבס לבין הצליל הקצר של הקלידים.',
    'center 40%',
  ],
};

export const editions = [
  { title: 'בין הפעימות', ids: ['needle', 'alley', 'roof', 'lantern'] },
  { title: 'בחדר הדאב', ids: ['harbour', 'copper', 'orchard', 'lilac'] },
  { title: 'כשהרחוב רוקד', ids: ['canal', 'silver', 'ember', 'last'] },
];

export const readings = {
  studio: {
    title: 'הסיפור של סטודיו וואן',
    text: 'קוקסון דוד פתח את האולפן בברנטפורד רואד בקינגסטון. בתולדות הלייבל הוא מתאר כיצד איסוף התקליטים הפך להקלטה של מוזיקאים מקומיים.',
    url: 'https://studioonerecords.com/pages/about-us',
    source: 'Studio One Records',
  },
  sound: {
    title: 'הרחוב הופך לרחבה',
    text: 'בקרנבל נוטינג היל פועלות מערכות הגברה נייחות. לכל צוות בחירת תקליטים ואופי משלו, והקהל בוחר לאיזו רחבה להצטרף.',
    url: 'https://nhcarnival.org/sound-systems',
    source: 'Notting Hill Carnival',
  },
  film: {
    title: 'מוזיקה עם קול ציבורי',
    text: 'הסרט של אונסק״ו מתעד רגאיי כמקום לפרשנות חברתית, לאמונה ולביטוי קהילתי בג׳מייקה.',
    url: 'https://www.unesco.org/archives/multimedia/document-4760',
    source: 'UNESCO',
    route: 'cinema',
    link: 'לצפייה בסרט בקולנוע',
  },
  yard: {
    title: 'חצר משותפת בטרנץ׳ טאון',
    text: 'קאלצ׳ר יארד בקינגסטון משמר את סיפורם של בוב מארלי, חברי הוויילרס ותושבי החצר שבה חיו ויצרו.',
    url: 'https://www.jnht.gov.jm/site_trench_town_culture_yard.php',
    source: 'Jamaica National Heritage Trust',
  },
};
const stories = {
  needle: 'studio',
  alley: 'studio',
  roof: 'film',
  lantern: 'sound',
  harbour: 'sound',
  copper: 'studio',
  orchard: 'studio',
  lilac: 'yard',
  canal: 'sound',
  silver: 'studio',
  ember: 'film',
  last: 'film',
};
export const catalog = cuts.map((cut) => {
  const [photo, headline, note, position] = notes[cut.id];
  return { ...cut, photo, headline, note, position, story: readings[stories[cut.id]] };
});
export const bookmarkKey = 'discovery.bookmarks.v1';
export function loadBookmarks(store) {
  try {
    const ids = JSON.parse(store.getItem(bookmarkKey));
    return Array.isArray(ids) ? [...new Set(ids.filter((id) => catalog.some((cut) => cut.id === id)))] : [];
  } catch {
    return [];
  }
}

// Editions change together at 00:00 UTC on Monday. A shared link to a cut is always stable.
export function editionAt(now = new Date()) {
  const monday = Date.UTC(2026, 11, 7),
    week = Math.floor((now.getTime() - monday) / 604800000);
  return editions[((week % editions.length) + editions.length) % editions.length];
}

// Keep the original section lengths: a chorus schedules its drum fill in its final bar.
export function preview(cut) {
  const bars = 4;
  return { song: makeSong(cut, true), steps: bars * 16, seconds: Math.round((bars * 4 * 60) / cut.bpm) };
}
