export const tracks = [
  { id: 'drums', label: 'תופים', patterns: ['One Drop', 'Rockers', 'Steppers'], players: ['Sticks','Deacon','Bongo Ray'], art:[0,2,1] },
  { id: 'bass', label: 'בס', patterns: ['שורשים', 'הליכה', 'סינקופה'], players: ['Tallman','Cool Breeze','Duppy'], art:[0,2,1] },
  { id: 'guitar', label: 'גיטרה', patterns: ['סקאנק', 'כפול', 'מרווח'], players: ['Sister Chop','Ratchet','Mento'], art:[0,1,2] },
  { id: 'keys', label: 'קלידים', patterns: ['בועות', 'אקורדים', 'צעדים'], players: ['Professor','Pearl','Jonesy'], art:[0,1,2] },
  { id: 'horns', label: 'נשיפה', patterns: ['קריאה', 'תשובה', 'פזמון'], players: ['Trumpet Ivan','Bones Delroy','Sister Winsome'], art:[0,1,2] },
  { id: 'perc', label: 'הקשה', patterns: ['שייקר', 'קונגה', 'טמבורין'], players: ['Pepper','Bam','Tambo'], art:[0,1,2] }
];

export const sections = {
  intro: { label: 'פתיחה', parts: ['drums', 'guitar', 'perc'] },
  verse: { label: 'בית', parts: ['drums', 'bass', 'guitar', 'keys'] },
  chorus: { label: 'פזמון', parts: tracks.map(t => t.id) },
  dub: { label: 'דאב', parts: ['drums', 'bass', 'keys', 'perc'] },
  outro: { label: 'סיום', parts: ['drums', 'bass', 'horns'] }
};

export const clamp = (number, low, high) => Math.max(low, Math.min(high, number));
const bounded = (v, min, max, fallback) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback;
export function section(type = 'verse', bars = 2) {
  return { type, bars, parts: [...sections[type].parts], fills: [] };
}

// Each house cut carries its own harmonic cycle, horn motif, swing, band and form.
const cut = (id,title,sleeve,bpm,key,variants,progression,hook,swing,form) => ({
  id,title,sleeve,bpm,key,variants,progression,hook,swing,
  form:form.split(' ').map(token=>{const [type,bars]=token.split('/');return section(type,Number(bars));})
});
export const cuts = [
  cut('needle','Needle at Dawn','#dba853',76,43,[0,0,0,0,0,0],[0,5,0,7],[0,3,0,5],.08,'intro/1 verse/4 chorus/2 dub/2 chorus/4 outro/1'),
  cut('lantern','Lantern Steppers','#73ba88',94,41,[2,2,1,2,2,1],[0,0,10,5],[0,5,3,7],.02,'intro/2 chorus/2 verse/4 chorus/4 dub/2 outro/2'),
  cut('harbour','Harbour After Dark','#bd8db7',68,45,[1,1,2,1,1,2],[0,8,3,7],[0,-2,3,0],.17,'dub/2 verse/4 dub/2 chorus/4 outro/2'),
  cut('copper','Copper Wire','#d77e62',84,38,[0,2,1,1,2,2],[0,3,5,8],[0,2,5,3],.12,'intro/2 verse/2 dub/1 chorus/4 verse/2 outro/2'),
  cut('alley','Alley Organ','#72aa9e',88,40,[1,0,0,2,0,2],[0,5,3,0],[0,5,2,-2],.21,'verse/2 intro/1 verse/4 chorus/2 dub/4 outro/1'),
  cut('silver','Silver Antenna','#a5b4c9',102,36,[2,1,1,2,1,0],[0,7,5,3],[0,3,7,5],.01,'intro/1 chorus/4 dub/2 verse/4 chorus/2 outro/1'),
  cut('orchard','Orchard Echo','#9ab75c',71,47,[0,1,2,0,2,1],[0,10,8,7],[0,-2,-4,3],.18,'intro/2 dub/4 verse/2 chorus/4 dub/2 outro/2'),
  cut('canal','Canal Rockers','#6492ae',82,43,[1,2,0,1,0,1],[0,3,10,5],[0,7,3,5],.09,'intro/1 verse/2 chorus/2 verse/4 dub/2 outro/1'),
  cut('ember','Ember Switch','#d8824d',109,41,[2,0,1,0,2,2],[0,5,8,5],[0,2,3,7],.03,'chorus/2 intro/1 verse/4 dub/1 chorus/4 outro/1'),
  cut('lilac','Lilac Transmission','#b397cc',74,38,[0,2,2,2,1,0],[0,8,5,7],[0,3,-2,-4],.24,'intro/2 verse/2 dub/4 chorus/2 verse/2 outro/2'),
  cut('roof','Roofline Shuffle','#c39466',91,45,[1,1,0,2,2,1],[0,7,3,5],[0,5,7,2],.15,'intro/1 verse/4 chorus/2 dub/1 chorus/4 outro/2'),
  cut('last','Last Light Version','#86a8a0',64,40,[0,0,2,1,0,2],[0,5,10,0],[0,-4,0,3],.2,'dub/2 intro/1 verse/4 chorus/2 dub/4 outro/2')
];

export function makeSong(cut = cuts[0], full = false) {
  const gains = [.86,.86,.63,.52,.54,.45];
  return { version: 1, bpm: cut.bpm, key: cut.key, progression:[...cut.progression],hook:[...cut.hook],swing:cut.swing,
    bars: full ? cut.form.map(p=>section(p.type,p.bars)) : ['intro','verse','chorus'].map(type=>section(type)),
    tracks: Object.fromEntries(tracks.map((t,i) => [t.id,{ gain:gains[i], muted:false, variation:cut.variants[i], steps:Array(16).fill(null) }])),
    fx: { echo: .12, spring: .09, filter: 0, master: .84 } };
}

export function restoreSong(raw) {
  const song = makeSong();
  if (!raw || raw.version !== 1 || !Array.isArray(raw.bars) || !raw.bars.length) return null;
  song.bars = raw.bars.slice(0,8).map(item => {
    if (!item || !Object.hasOwn(sections,item.type)) return section();
    const s = section(item.type, Math.round(bounded(item.bars,1,4,2)));
    if (Array.isArray(item.parts)) s.parts = tracks.map(t => t.id).filter(id => item.parts.includes(id));
    if (Array.isArray(item.fills)) s.fills = [0,1,2,3].filter(n => item.fills.includes(n));
    return s;
  });
  song.bpm = Math.round(bounded(raw.bpm,60,130,song.bpm));
  song.key = Math.round(bounded(raw.key,36,52,song.key));
  for(const field of ['progression','hook']) if(Array.isArray(raw[field])&&raw[field].length===4)
    song[field]=raw[field].map((n,i)=>Math.round(bounded(n,-7,12,song[field][i])));
  song.swing=bounded(raw.swing,0,.35,song.swing);
  for (const t of tracks) {
    const lane=raw.tracks?.[t.id], def=song.tracks[t.id];
    def.gain=bounded(lane?.gain,0,1,def.gain);
    def.muted=lane?.muted === true;
    def.variation=Math.round(bounded(lane?.variation,0,2,def.variation));
    if (Array.isArray(lane?.steps)) def.steps=Array.from({length:16},(_,n) =>
      lane.steps[n] === 0 || lane.steps[n] === 1 ? lane.steps[n] : null);
  }
  for (const k of Object.keys(song.fx)) song.fx[k]=bounded(raw.fx?.[k],0,1,song.fx[k]);
  return song;
}

export const totalBars = song => song.bars.reduce((n,s) => n+s.bars, 0);
export function locate(song, bar) {
  let offset = 0;
  for (const [index,part] of song.bars.entries()) {
    if (bar < offset + part.bars) return { sectionIndex:index, localBar:bar-offset, part };
    offset += part.bars;
  }
  return null;
}

// Sixteenth notes share one clock. Each voice responds to the current section,
// chord and player variation, so changing a musician changes the composition.
export function scoreStep(song, absoluteStep, fill = false) {
  const bar = Math.floor(absoluteStep/16), pos = absoluteStep%16;
  const where = locate(song, bar);
  if (!where) return [];
  const { part,localBar } = where;
  const degree = song.progression[bar % song.progression.length];
  const root = song.key+degree, v = id => song.tracks[id].variation;
  const events=[];
  const hit=(id, voice, midi=0, velocity=1, length=1) => {
    if (part.parts.includes(id)) events.push({ id, voice, midi, velocity, length });
  };
  if ([[8],[0,8,14],[0,4,8,12]][v('drums')].includes(pos)) hit('drums','kick',0,1);
  if ((v('drums') === 1 ? [4,12] : [8]).includes(pos)) hit('drums','rim',0,.9);
  if (pos%2===0) hit('drums','hat',0,pos%4===0 ? .35 : .65);
  if ((fill || part.fills.includes(localBar) || (part.type === 'chorus' && localBar === part.bars-1)) && pos>=12)
    hit('drums','rim',0,.3 + (pos-12)*.16,.65);
  const bassBars = [
    [[0,0,2.7],[6,0,1.3],[10,7,1.8],[14,3,1.1]],
    [[0,0,2],[3,3,1],[6,5,1.6],[8,7,2],[12,5,1.5],[14,3,1.2]],
    [[0,0,3],[5,7,1.4],[9,12,1.8],[11,10,1],[14,7,1.2]]
  ];
  for (const [n,p,l] of bassBars[v('bass')]) if (pos === n) hit('bass','bass',root-12+p,.9,l);
  const skank = [[2,6,10,14],[2,3,6,10,11,14],[6,14]][v('guitar')];
  if (skank.includes(pos)) for (const interval of [0,[3,8,10].includes(degree)?4:3,7]) hit('guitar','guitar',root+12+interval, .63, .56);
  const bubble = [[1,3,9,11],[2,10],[3,7,11,15]][v('keys')];
  if (bubble.includes(pos)) {
    const pitch=root+12+[7,10,3,5][Math.floor(pos/4)];
    hit('keys','organ',pitch,.68,.9);
    if (v('keys')===1) hit('keys','organ',pitch+5,.48,.9);
  }
  const calls = [
    [[4,7,1.8],[7,10,1],[10,7,2]],
    [[2,3,1.5],[6,5,1.6],[12,0,2]],
    [[0,7,1.8],[6,10,2.6],[11,12,1],[13,10,2]]
  ];
  for (const [n,p,l] of calls[v('horns')]) if (pos===n) hit('horns','horn',root+12+p+song.hook[(bar+Math.floor(pos/4))%4],.7,l);
  const perc = [[1,3,5,7,9,11,13,15],[2,6,10,14],[0,6,12]][v('perc')];
  if (perc.includes(pos)) hit('perc',['shaker','conga','tambourine'][v('perc')],0,pos%4===3?.64:.4);
  for (const id of part.parts) {
    if (song.tracks[id].steps[pos] !== 1 || events.some(e => e.id === id)) continue;
    const voice = {drums:'rim',bass:'bass',guitar:'guitar',keys:'organ',horns:'horn',perc:'wood'}[id];
    const pitch = id==='bass' ? root-12 : root+12;
    hit(id,voice,pitch,.82,id==='bass'?1.6:.9);
  }
  return events.filter(e => song.tracks[e.id].steps[pos] !== 0);
}
