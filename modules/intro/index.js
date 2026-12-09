const url = name => new URL(name, import.meta.url).href;
const icon = paths => '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">' + paths + '</svg>';
const playIcon = icon('<path d="M7 3v18l14-9z"/>');
const pauseIcon = icon('<path d="M5 4h5v16H5zm9 0h5v16h-5z"/>');
const soundIcon = icon('<path d="M3 9h4l5-5v16l-5-5H3zm12-2a7 7 0 010 10l-1.4-1.4a5 5 0 000-7.2zm3-3a11 11 0 010 16l-1.4-1.4a9 9 0 000-13.2z"/>');
const mutedIcon = icon('<path d="M3 9h4l5-5v16l-5-5H3zm11.8 1.2 1.4-1.4 2.3 2.3 2.3-2.3 1.4 1.4-2.3 2.3 2.3 2.3-1.4 1.4-2.3-2.3-2.3 2.3-1.4-1.4 2.3-2.3z"/>');

function stylesheet() {
  if (document.getElementById('shanzia-intro-css')) return;
  const link = document.createElement('link');
  Object.assign(link, {id:'shanzia-intro-css', rel:'stylesheet', href:url('intro.css')});
  document.head.append(link);
}

/** Mount the welcome film. Calling the returned disposer stops all playback. */
export function mountIntro(root, ctx) {
  stylesheet();
  const page = document.createElement('section');
  page.className = 'sz-intro';
  page.dir = 'rtl';
  page.setAttribute('aria-labelledby','sz-intro-title');
  page.innerHTML = `
    <header class="sz-intro-head">
      <img class="sz-intro-wordmark" alt="Shanzia" width="636" height="54">
      <a class="sz-intro-skip" href="#map" data-route="map">דילוג למפה</a>
    </header>
    <div class="sz-intro-cinema">
      <video playsinline muted loop preload="none" width="640" height="360" aria-label="סרט פתיחה: מהמזח של קינגסטון, דרך חנות התקליטים ועד לבמה" disablepictureinpicture></video>
      <span class="sz-intro-place" lang="en" dir="ltr">KINGSTON, JAMAICA</span>
      <div class="sz-intro-transport" role="group" aria-label="בקרת סרט הפתיחה">
        <button type="button" data-play></button>
        <button type="button" data-audio></button>
        <span class="sz-intro-duration" dir="ltr" aria-label="אורך הסרט 15 שניות">0:15</span>
      </div>
    </div>
    <div class="sz-intro-bottom"><h1 id="sz-intro-title">לפני שהביט נכנס</h1>
    <p class="sz-intro-lede">מהמזח אל חנות התקליטים, ומשם לבמה. בחרו קצב, הוסיפו גיטרה ושמעו איך הבית משתנה.</p>
    <div class="sz-intro-choices">
      <a class="sz-intro-primary" href="#stage" data-route="stage"><span aria-hidden="true">♫</span> ליצור ביט ראשון</a>
      <a href="#discover" data-route="discover">לגלות מוזיקה</a>
    </div>
    <p class="sz-intro-status" role="status" aria-live="polite" hidden></p></div>`;
  root.replaceChildren(page);
  page.querySelector('.sz-intro-wordmark').src = url('../../assets/ui/wordmark.png');
  const video = page.querySelector('video');
  const play = page.querySelector('[data-play]');
  const sound = page.querySelector('[data-audio]');
  const status = page.querySelector('[role=status]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const abort = new AbortController();
  const options = {signal:abort.signal};
  let disposed = false, resumeWhenVisible = false, attempted = 0;
  let previousPlay, previousMuted, previousSoundLabel;
  const portrait = window.matchMedia('(max-width: 700px) and (orientation: portrait)');
  let movieName;
  function frameFilm() {
    const tall=portrait.matches;
    movieName=tall?'kingston-at-dusk-portrait.mp4':'kingston-at-dusk.mp4';
    page.dataset.framing=tall?'portrait':'wide';
    video.poster=url(tall?'harbour-portrait.png':'harbour-poster.png');
    video.width=tall?432:640; video.height=tall?540:360;
  }
  frameFilm();
  video.playsInline = true;
  video.muted = true;
  video.defaultMuted = true;

  function controls() {
    const playing = !video.paused && !video.ended;
    if (previousPlay !== playing) {
      previousPlay = playing;
      play.innerHTML = (playing ? pauseIcon : playIcon) + '<span>' + (playing?'השהיה':'ניגון') + '</span>';
      play.setAttribute('aria-label',playing?'השהיית הסרט':'ניגון הסרט');
    }
    const audioLabel = video.muted ? (playing?'הפעלת המוזיקה':'ניגון עם מוזיקה') : 'השתקת המוזיקה';
    if (previousSoundLabel !== audioLabel || previousMuted !== video.muted) {
      previousSoundLabel = audioLabel;
      previousMuted = video.muted;
      sound.innerHTML = (video.muted ? mutedIcon : soundIcon) + '<span>' + audioLabel + '</span>';
      sound.setAttribute('aria-label',audioLabel);
    }
  }
  function inform(text) {
    status.hidden = !text;
    status.textContent = text;
  }
  function start(userInitiated) {
    if (disposed) return;
    const attempt = ++attempted;
    if (!video.hasAttribute('src')) video.src = url(movieName);
    // play() stays in the same event handler as the audio gesture on iOS.
    const pending = video.play();
    pending?.then(() => {
      if (disposed || attempt !== attempted) return;
      inform(''); controls();
    }).catch(error => {
      if (disposed || attempt !== attempted || error?.name === 'AbortError') return;
      video.muted = true;
      controls();
      if (userInitiated) inform('הסרט לא התחיל. אפשר לנסות שוב או להיכנס למשחק.');
    });
  }
  function pause() {
    attempted++;
    video.pause();
    controls();
  }
  for (const event of ['play','playing','pause','ended','volumechange']) video.addEventListener(event,controls,options);
  video.addEventListener('error',() => {
    if (!video.hasAttribute('src')) return;
    inform('הסרט לא נטען. אפשר להיכנס למשחק או לנסות לנגן שוב.');
    video.removeAttribute('src');
    controls();
  },options);
  play.addEventListener('click',() => {
    if (video.paused) start(true); else pause();
  },options);
  sound.addEventListener('click',() => {
    video.muted = !video.muted;
    if (!video.muted && video.paused) start(true);
    controls();
  },options);
  for (const link of page.querySelectorAll('[data-route]')) link.addEventListener('click',e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); pause(); ctx.go(link.dataset.route);
  },options);
  portrait.addEventListener('change',() => {
    const wasPlaying=!video.paused;
    const hadMedia=video.hasAttribute('src');
    const time=video.currentTime;
    pause(); frameFilm();
    if (!hadMedia) return;
    video.removeAttribute('src'); video.load();
    if (!wasPlaying) return;
    const nextURL=url(movieName);
    video.addEventListener('loadedmetadata',() => {
      if (!disposed && video.currentSrc===nextURL && Number.isFinite(time)) video.currentTime=Math.min(time,video.duration || time);
    },{once:true,signal:abort.signal});
    start(false);
  },options);
  motion.addEventListener('change',event => {
    if (event.matches) { resumeWhenVisible=false; pause(); }
  },options);
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {
      resumeWhenVisible = !video.paused;
      pause();
    } else if (resumeWhenVisible && !motion.matches && video.muted) {
      resumeWhenVisible=false; start(false);
    } else resumeWhenVisible=false;
  },options);
  controls();
  if (!motion.matches && !document.hidden) start(false);
  return () => {
    if (disposed) return;
    disposed=true; attempted++; abort.abort();
    video.pause(); video.muted=true; video.removeAttribute('src'); video.load(); page.remove();
  };
}
