// Original synthesized teaching cues. All signals are created locally with Web Audio.
// No audio file, catalogue preview, recording, external endpoint or player is used here.
export const earPuzzle = {
  id: 'ear',
  title: 'מהאוזן · אתגר שמיעה',
  rows: 7,
  cols: 12,
  clues: [
    {
      num: 1,
      dir: 'down',
      row: 0,
      col: 10,
      answer: 'GLIDE',
      clue: 'איזו תנועה בגובה הצליל שומעים בסינתיסייזר?',
      en: 'What smooth change in pitch does the synth make?',
      description: 'צליל רציף מחליק מצליל נמוך לגבוה בלי מדרגות ביניהם.',
    },
    {
      num: 2,
      dir: 'across',
      row: 2,
      col: 1,
      answer: 'REVERB',
      clue: 'איזה אפקט משנה את תחושת החלל במכה השנייה?',
      en: 'Which effect changes the space around the second hit?',
      description: 'הנקישה הראשונה יבשה. לשנייה נשאר זנב צפוף ודועך, כמו בחדר מהדהד.',
    },
    {
      num: 3,
      dir: 'down',
      row: 2,
      col: 2,
      answer: 'ECHO',
      clue: 'איזה אפקט מחזיר את הצליל אחרי הנגינה?',
      en: 'Which effect sends the note back after it is played?',
      description: 'אחרי הצליל הראשון נשמעות חזרות נפרדות במרווח זמן קבוע. כל חזרה שקטה מקודמתה.',
    },
    {
      num: 4,
      dir: 'down',
      row: 2,
      col: 6,
      answer: 'BASS',
      clue: 'איזה תפקיד בלהקה מנגן את הקו הזה?',
      en: 'Which band role plays this low line?',
      description: 'רצף תווים נמוכים ועגולים משרטט קו מלודי קצר מתחת לשאר הכלים.',
    },
    {
      num: 5,
      dir: 'down',
      row: 2,
      col: 8,
      answer: 'SKANK',
      clue: 'איך נקראת נגינת האקורדים הזאת ברגאיי?',
      en: 'What do reggae players call these offbeat chord chops?',
      description: 'בין פעימות המטרונום נשמע אקורד חד, קצר וקטוע על האוף־ביט.',
    },
    {
      num: 6,
      dir: 'across',
      row: 4,
      col: 0,
      answer: 'HIHAT',
      clue: 'איזה חלק מתכתי של מערכת התופים מנגן כאן?',
      en: 'Which pair of metal cymbals keeps time here?',
      description: 'נקישות מתכתיות ודקות חוזרות בקצב. באחת מהן המצילות נפתחות והצליל מתארך.',
    },
    {
      num: 7,
      dir: 'across',
      row: 4,
      col: 6,
      answer: 'SNARE',
      clue: 'איזה תוף משמיע את המכה החדה המרשרשת?',
      en: 'Which drum produces this sharp, rattling backbeat?',
      description: 'מכה חדה עם גוף קצר ורעש של רשת מתכת מתחת לעור.',
    },
    {
      num: 8,
      dir: 'across',
      row: 6,
      col: 8,
      answer: 'KICK',
      clue: 'איזה תוף מפיק את המכות הנמוכות האלה?',
      en: 'Which foot-operated drum makes these low thumps?',
      description: 'כל מכה מתחילה בנקישה, יורדת מהר בגובה ומשאירה פעימה נמוכה וקצרה.',
    },
  ],
};

function noiseBuffer(ctx, seconds, seed, reverb = false) {
  const length = Math.ceil(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let v = seed;
  for (let i = 0; i < length; i++) {
    v = (Math.imul(1664525, v) + 1013904223) >>> 0;
    const envelope = reverb ? (1 - i / length) ** 3 : 1;
    samples[i] = ((v / 0x100000000) * 2 - 1) * envelope;
  }
  return buffer;
}

// Return the time in seconds from the scheduled start to the end of this cue.
export function renderCue(ctx, output, kind, start) {
  function envelope(at, length, volume, destination) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(destination);
    return gain;
  }
  function tone(offset, length, hz, endHz, type, volume, destination = output, fullGlide = false) {
    const at = start + offset,
      osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    if (endHz !== hz)
      osc.frequency.exponentialRampToValueAtTime(endHz, at + length * (fullGlide ? 0.86 : 0.48));
    osc.connect(envelope(at, length, volume, destination));
    osc.start(at);
    osc.stop(at + length);
  }
  function hiss(offset, length, hz, volume, filterType, seed, destination = output) {
    const at = start + offset,
      source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    source.buffer = noiseBuffer(ctx, length, seed);
    filter.type = filterType;
    filter.frequency.value = hz;
    filter.Q.value = 0.7;
    source.connect(filter).connect(envelope(at, length, volume, destination));
    source.start(at);
    source.stop(at + length);
  }
  switch (kind) {
    case 'KICK':
      for (const t of [0, 0.48, 0.96]) tone(t, 0.28, 145, 45, 'sine', 0.85);
      return 1.3;
    case 'SNARE':
      for (const [i, t] of [0, 0.52, 0.85, 1.04].entries()) {
        const strength = i === 2 ? 0.28 : 0.75;
        tone(t, 0.115, 195, 133, 'triangle', strength * 0.48);
        hiss(t, 0.22, 1700, strength, 'bandpass', i + 31);
      }
      return 1.35;
    case 'HIHAT':
      for (let i = 0; i < 7; i++)
        hiss(i * 0.19, i === 5 ? 0.32 : 0.08, 6800, i % 2 ? 0.75 : 0.51, 'highpass', 105 + i);
      return 1.43;
    case 'BASS':
      for (const [t, hz, d] of [
        [0, 73.42, 0.33],
        [0.42, 87.31, 0.23],
        [0.7, 98, 0.29],
        [1.08, 65.41, 0.44],
      ])
        tone(t, d, hz, hz, 'triangle', 0.8);
      return 1.62;
    case 'SKANK':
      for (let i = 0; i < 4; i++) {
        tone(i * 0.4, 0.055, 740, 580, 'sine', 0.18);
        for (const hz of [196, 246.94, 293.66]) tone(i * 0.4 + 0.2, 0.095, hz, hz, 'triangle', 0.21);
      }
      return 1.62;
    case 'GLIDE':
      tone(0, 0.96, 180, 670, 'triangle', 0.68, output, true);
      tone(1.03, 0.62, 670, 240, 'triangle', 0.5, output, true);
      return 1.75;
    case 'ECHO':
      for (let i = 0; i < 5; i++) tone(i * 0.28, 0.19, 392, 392, 'triangle', 0.78 * 0.63 ** i);
      return 1.44;
    case 'REVERB': {
      const wet = ctx.createConvolver();
      wet.buffer = noiseBuffer(ctx, 1.55, 913, true);
      wet.connect(output);
      tone(0, 0.15, 440, 295, 'triangle', 0.65);
      tone(0.53, 0.15, 440, 295, 'triangle', 0.65);
      tone(0.53, 0.15, 440, 295, 'triangle', 0.8, wet);
      return 2.27;
    }
    default:
      throw Error('Unknown musical cue');
  }
}

export function makeCuePlayer(onState) {
  let audio = null,
    timer = null,
    generation = 0;
  function stop() {
    generation++;
    clearTimeout(timer);
    timer = null;
    if (audio) audio.close().catch(() => {});
    audio = null;
    onState(false);
  }
  async function play(kind) {
    stop();
    const token = generation;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    try {
      const ctx = (audio = new Audio());
      await ctx.resume();
      if (token !== generation) return false;
      const gain = ctx.createGain();
      gain.gain.value = 0.39;
      gain.connect(ctx.destination);
      const length = renderCue(ctx, gain, kind, ctx.currentTime + 0.035);
      onState(true);
      timer = setTimeout(stop, Math.ceil((length + 0.07) * 1000));
      return true;
    } catch {
      if (token === generation) stop();
      return false;
    }
  }
  return { play, stop };
}
