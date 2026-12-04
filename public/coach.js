// Prayer guide: a learning aid that takes one person through a prayer, word by word.
// It is NOT an imam and nobody follows it: the person prays alone and says every word themselves.
// The app only says each line first (where a recording exists), then waits while they repeat it.
// This whole feature lives in this one file, plus one route in tools.js and two links, so it is easy to remove.
import { html, useState, useEffect, useRef } from './vendor/preact-htm.js';
import { getSettings, setSettings, onSettings, isDv, todayKey, getJSON, ayahUrl } from './lib.js';
import { PrayerFigure } from './figures.js';

const L = (en, dv) => (isDv() ? dv : en);
const tools = () => getSettings().tools || {};
const saveTools = (patch) => setSettings({ tools: { ...tools(), ...patch } });
function useS() { const [, f] = useState(0); useEffect(() => onSettings(() => f((n) => n + 1)), []); return getSettings(); }

// [id, English, Dhivehi, rak'ahs, index on the prayer tracker or -1, recited aloud?]
const PRAYERS = [['fajr', 'Fajr', 'ފަތިސް', 2, 0, true], ['dhuhr', 'Dhuhr', 'މެންދުރު', 4, 1, false], ['asr', 'Asr', 'ޢަޞްރު', 4, 2, false], ['maghrib', 'Maghrib', 'މަޣްރިބު', 3, 3, true], ['isha', 'Isha', 'ޢިޝާ', 4, 4, true], ['sunnah', 'Two rak\'ahs (sunnah)', 'ދެ ރަކުޢަތް (ސުންނަތް)', 2, -1, false]];
const DEFAULT_POOL = [103, 108, 112, 110, 109, 113, 114, 107, 106, 105, 111, 102, 101, 100, 99, 97, 95, 94, 93];
const MEAN = {
  takbir: ['Allah is the Greatest.', 'ﷲ އީ އެންމެ ބޮޑު ރަސްކަލާނގެއެވެ.'],
  ruku: ['Glory be to my Lord, the Magnificent. (three times)', 'ބޮޑުވެގެންވާ އަޅުގަނޑުގެ ވެރިރަސްކަލާނގެ ހުސްޠާހިރުވަންތައެވެ. (ތިން ފަހަރު)'],
  itidal: ['Allah hears the one who praises Him. Our Lord, and to You belongs all praise.', 'ޙަމްދުކުރާ މީހާގެ ޙަމްދު ﷲ އައްސަވައެވެ. އަޅުގަނޑުމެންގެ ވެރިރަސްކަލާކޯ، ޙަމްދު ޙައްޤުވެގެންވަނީ އިބަރަސްކަލާނގެއަށެވެ.'],
  sujud: ['Glory be to my Lord, the Most High. (three times)', 'އެންމެ މަތިވެރި އަޅުގަނޑުގެ ވެރިރަސްކަލާނގެ ހުސްޠާހިރުވަންތައެވެ. (ތިން ފަހަރު)'],
  sit: ['My Lord, forgive me. My Lord, forgive me.', 'އަޅުގަނޑުގެ ވެރިރަސްކަލާކޯ، އަޅުގަނޑަށް ފާފަ ފުއްސަވާނދޭވެ. (ދެ ފަހަރު)'],
  tashahhud: ['The tashahhud: greetings to Allah, peace on the Prophet ﷺ and on the righteous, and the two testimonies.', 'އައްތަޙިއްޔާތު: ﷲ އަށް ތަޙިއްޔާތް، ނަބިއްޔާ ﷺ އަށާއި ޞާލިޙުންނަށް ސަލާމް، އަދި ދެ ޝަހާދަތް.'],
  salawat: ['Blessings on the Prophet ﷺ and his family, as on Ibrahim and his family.', 'އިބްރާހީމްގެފާނާއި އެކަލޭގެފާނުގެ އާލުންނަށް ފަދައިން، ނަބިއްޔާ ﷺ އަށާއި އާލުންނަށް ޞަލަވާތް.'],
  shortSalawat: ['O Allah, send blessings on Muhammad.', 'ޔާ ﷲ! މުޙައްމަދުގެފާނަށް ޞަލަވާތް ލައްވާނދޭވެ.'],
  before: ['Refuge from the punishment of Hell and the grave, from the trials of life and death, and from the Dajjal.', 'ނަރަކައިގެ ޢަޛާބާއި، ކަށްވަޅުގެ ޢަޛާބާއި، ދިރިއުޅުމާއި މަރުގެ ފިތުނައާއި، ދައްޖާލުގެ ފިތުނައިން ރައްކާތެރިކުރެއްވުން އެދި.'],
  salam: ['Peace be on you, and the mercy of Allah.', 'ތިޔަބައިމީހުންގެ މައްޗަށް ސަލާމާއި ﷲ ގެ ރަޙްމަތް ހުށްޓެވެ.'],
  qunut: ['The qunut: asking Allah for guidance, wellbeing and blessing.', 'ޤުނޫތު: ހިދާޔަތާއި، ޢާފިޔަތާއި، ބަރަކާތް އެދި ދަންނަވާ ދުޢާ.'],
  opening: ['The opening dua (sunnah).', 'ފެށުމުގެ ދުޢާ (ސުންނަތް).'],
};
// The words as the recording says them, so what is heard and what is read are the same.
// The fuller wording of each stays on its own page under "How to pray".
const A = '/audio/dua/';
const HEARD = {
  'salah-03-opening-dua': { url: A + 'salah-03-opening-dua.mp3', cut: [[' مُسْلِمًا', ''], [' musliman', '']] },
  'salah-06-ruku': { url: A + 'salah-06-ruku.mp3', ar: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ', tr: 'Subhana rabbiyal-\'azim' },
  'salah-07-itidal': { url: A + 'salah-07-itidal.mp3', ar: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ، رَبَّنَا وَلَكَ الْحَمْدُ', tr: 'Sami\'allahu liman hamidah. Rabbana wa lakal-hamd.' },
  'salah-08-sujud': { url: A + 'salah-08-sujud.mp3', ar: 'سُبْحَانَ رَبِّيَ الْأَعْلَى', tr: 'Subhana rabbiyal-a\'la' },
  'salah-09-sitting': { url: A + 'salah-09-sitting.mp3', ar: 'رَبِّ اغْفِرْ لِي، رَبِّ اغْفِرْ لِي', tr: 'Rabbighfir li, rabbighfir li' },
  'salah-12-salawat': { url: A + 'salah-12-salawat.mp3', ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ', tr: 'Allahumma salli \'ala Muhammadin wa \'ala ali Muhammad, kama sallayta \'ala Ibrahima wa \'ala ali Ibrahim, innaka hamidum-majid. Allahumma barik \'ala Muhammadin wa \'ala ali Muhammad, kama barakta \'ala Ibrahima wa \'ala ali Ibrahim, innaka hamidum-majid.' },
  'salah-13-dua-before-salam': { url: A + 'salah-13-dua-before-salam.mp3', ar: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، وَمِنْ عَذَابِ جَهَنَّمَ، وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ، وَمِنْ شَرِّ فِتْنَةِ الْمَسِيحِ الدَّجَّالِ', tr: 'Allahumma inni a\'udhu bika min \'adhabil-qabr, wa min \'adhabi jahannam, wa min fitnatil-mahya wal-mamat, wa min sharri fitnatil-masihid-dajjal.' },
  'salah-14-salam': { url: A + 'salah-14-salam.mp3' },
};
const TITLES = {
  takbir: ['The opening takbir', 'ތަކްބީރަތުލްއިޙްރާމް'], opening: ['The opening dua', 'ފެށުމުގެ ދުޢާ'], fatiha: ['Al-Fatihah', 'ފާތިޙާ ސޫރަތް'], surah: ['A surah', 'ސޫރަތެއް'], ruku: ['Bow (ruku)', 'ރުކޫޢު'], itidal: ['Stand up straight', 'ސީދާ ކޮޅަށް ތެދުވުން'],
  qunut: ['The qunut', 'ޤުނޫތު'], sujud: ['Prostrate (sujud)', 'ސަޖިދަ'], sit: ['Sit', 'އިށީނުން'], sujud2: ['Prostrate again', 'ދެވަނަ ސަޖިދަ'], rise: ['Stand for the next rak\'ah', 'އަނެއް ރަކުޢަތަށް ތެދުވުން'],
  tash1: ['The first tashahhud', 'ފުރަތަމަ އައްތަޙިއްޔާތު'], tash2: ['The final tashahhud', 'ފަހު އައްތަޙިއްޔާތު'], salam: ['The salam', 'ސަލާމްދިނުން'],
};

const estimate = (ar) => Math.max(3, Math.round(ar.replace(/[ً-ٰۖ-ۭ\s]/g, '').length * 0.19 + 1.5));
async function loadSurah(n) {
  const [d, w] = await Promise.all([getJSON(`/quran/${n}.json`), getJSON(`/quran/wbw/${n}.json`).catch(() => ({}))]);
  const parts = d.ayahs.map((a, i) => ({ ar: a[0], tr: (w[i + 1] || []).map((x) => x[0]).join(' '), mean: isDv() ? a[2] : a[1], url: ayahUrl(n, i + 1), secs: estimate(a[0]), kind: 'quran' }));
  // every surah but al-Fatihah is opened with the basmala, which is not counted among its ayahs
  if (n !== 1 && n !== 9) parts.unshift({ ar: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', tr: 'bismi l-lahi l-raḥmāni l-raḥīmi', mean: L('In the name of Allah, the Most Gracious, the Most Merciful.', 'ރަޙްމާންވަންތަ ރަޙީމްވަންތަ ﷲ ގެ އިސްމުފުޅުން.'), url: ayahUrl(1, 1), secs: 5, kind: 'quran' });
  return { n, name: d.name, parts, secs: parts.reduce((s, p) => s + p.secs, 0) };
}

// Works out the whole prayer as a list of steps, and picks two surahs that fit the time.
export async function buildPrayer(o) {
  // If repeating every line would run past the time chosen, the pauses are dropped and the person recites along instead.
  const full = await buildOnce(o);
  if (!o.repeat || o.voice === 'chime' || full.secs <= o.minutes * 60 * 1.08) return { ...full, repeat: o.repeat, tight: false };
  return { ...(await buildOnce({ ...o, repeat: false })), repeat: false, tight: true };
}
async function buildOnce({ prayer, minutes, short, qunut, pace, repeat, voice, pool }) {
  const P = PRAYERS.find((p) => p[0] === prayer), rakahs = short && P[3] === 4 ? 2 : P[3];
  const items = Object.fromEntries((await getJSON('/api/sections/salah-steps')).items.map((i) => [i.id, i]));
  const it = (id, key, secs, url, kind = 'word') => {
    const h = HEARD[id] || {}; let ar = h.ar || items[id].arabic, tr = h.tr || items[id].translit;
    for (const [a, b] of h.cut || []) { ar = ar.replace(a, b); tr = tr.replace(a, b); }
    return { ar, tr, mean: L(...MEAN[key]), secs, url: url || h.url, kind };
  };
  const takbir = () => ({ ...it('salah-02-takbir', 'takbir', 3, '/audio/dua/salah-02-takbir.mp3', 'takbir') });
  const fatiha = await loadSurah(1);
  const said = (secs) => secs * (repeat && voice !== 'chime' ? 2.15 : 1) * pace; // heard once, then said back
  const perRakah = (3 * 3 + 9 + 5 + 9 + 6 + 9) * pace + said(fatiha.secs);
  const fixed = rakahs * perRakah + (rakahs > 2 ? 42 * pace : 0) + 80 * pace + 12;
  const budget = Math.max(0, minutes * 60 * 0.85 - fixed); // the rest of the time is kept for the words after the prayer
  const all = await Promise.all([...new Set((pool.length >= 2 ? pool : DEFAULT_POOL).filter((n) => n !== 1))].slice(0, 40).map(loadSurah));
  // The longest pair that fits, the first surah earlier in the mushaf than the second, as is the sunnah.
  let best = null;
  for (const a of all) for (const b of all) { if (a.n >= b.n) continue; const s = said(a.secs + b.secs); if (s <= budget && (!best || s > best.s)) best = { a, b, s }; }
  if (!best) { const two = [...all].sort((x, y) => x.secs - y.secs).slice(0, 2).sort((x, y) => x.n - y.n); best = { a: two[0], b: two[1] || two[0] }; }
  const steps = [], add = (r, key, pose, parts, note) => steps.push({ r, key, title: L(...TITLES[key]), pose, parts, note });
  for (let r = 1; r <= rakahs; r++) {
    if (r === 1) {
      add(r, 'takbir', 'raise', [takbir()], L('Stand facing the qiblah. Intend the prayer in your heart, raise your hands and say:', 'ޤިބުލައަށް ކުރިމަތިލައި ކޮޅަށް ހުރެ، ހިތުން ނިޔަތްގަނެ، ދެއަތް އުފުލައި ކިޔާށެވެ:'));
      if (minutes >= 15 && voice !== 'chime') add(r, 'opening', 'fold', [it('salah-03-opening-dua', 'opening', 23, '', 'dua')]);
    }
    add(r, 'fatiha', 'fold', fatiha.parts, r === 1 && !P[5] ? L('In this prayer the recitation is said quietly.', 'މި ނަމާދުގައި ކިޔެވުން ކިޔަނީ ސިއްރުންނެވެ.') : '');
    if (r <= 2) { const su = r === 1 ? best.a : best.b; steps.push({ r, key: 'surah', title: `${L('Surah', 'ސޫރަތް')} ${su.name}`, pose: 'fold', parts: su.parts, surah: su.n }); }
    add(r, 'ruku', 'bow', [takbir(), it('salah-06-ruku', 'ruku', 9)]);
    add(r, 'itidal', 'stand', [it('salah-07-itidal', 'itidal', 7)]);
    if (prayer === 'fajr' && qunut && r === 2) { const q = (await getJSON('/api/sections/duas-after-salah')).items.find((i) => i.id === 'dua-qunut'); if (q) add(r, 'qunut', 'dua', [{ ar: q.arabic, tr: q.translit, mean: L(...MEAN.qunut), secs: 40, url: '/audio/dua/dua-qunut.mp3', kind: 'dua' }]); }
    add(r, 'sujud', 'sujud', [takbir(), it('salah-08-sujud', 'sujud', 9)]);
    add(r, 'sit', 'sit', [takbir(), it('salah-09-sitting', 'sit', 5)]);
    add(r, 'sujud2', 'sujud', [takbir(), it('salah-08-sujud', 'sujud', 9)]);
    if (r === rakahs) {
      const parts = [takbir(), it('salah-11-tashahhud', 'tashahhud', 34), it('salah-12-salawat', 'salawat', 28, '', 'dua')];
      if (minutes >= 10) parts.push(it('salah-13-dua-before-salam', 'before', 17, '', 'dua'));
      add(r, 'tash2', 'point', parts);
      add(r, 'salam', 'salamR', [{ ...it('salah-14-salam', 'salam', 4), pose: 'salamR', hint: L('Turn your head to the right', 'ކަނާތަށް އެނބުރި') }, { ...it('salah-14-salam', 'salam', 4), pose: 'salamL', hint: L('Turn your head to the left', 'ވާތަށް އެނބުރި') }]);
    } else if (r === 2) {
      add(r, 'tash1', 'point', [takbir(), it('salah-11-tashahhud', 'tashahhud', 34), { ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', tr: 'Allahumma salli \'ala Muhammad', mean: L(...MEAN.shortSalawat), secs: 5, kind: 'word' }]);
      add(r + 1, 'rise', 'stand', [takbir()]);
    } else add(r + 1, 'rise', 'stand', [takbir()]);
  }
  const total = steps.reduce((s, st) => s + st.parts.reduce((x, p) => x + (p.kind === 'quran' || (p.url && voice !== 'chime') ? said(p.secs) : p.secs * pace), 0), 0);
  return { steps, rakahs, surahs: [best.a.name, best.b.name], secs: Math.round(total), P };
}

let actx;
function chime(high) {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime; o.type = 'sine'; o.frequency.value = high ? 784 : 523;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7); o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.75); } catch {}
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Runner({ plan, opts, onExit }) {
  const [pos, setPos] = useState({ i: 0, j: 0, phase: 'ready', left: 0 });
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const ctl = useRef({ paused: false, skip: 0, jump: null, dead: false, audio: null });
  const { steps } = plan;
  useEffect(() => {
    const c = ctl.current; c.dead = false;
    try { window.scrollTo(0, 0); } catch {}
    const audio = c.audio = new Audio(); audio.preload = 'auto';
    let lock = null; const wake = () => { try { navigator.wakeLock && navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {}); } catch {} };
    wake(); const vis = () => document.visibilityState === 'visible' && wake(); document.addEventListener('visibilitychange', vis);
    const t0 = Date.now(); let pausedMs = 0, pauseAt = 0;
    const clock = setInterval(() => { if (c.paused) { if (!pauseAt) pauseAt = Date.now(); } else { if (pauseAt) { pausedMs += Date.now() - pauseAt; pauseAt = 0; } setElapsed((Date.now() - t0 - pausedMs) / 1000); } }, 500);
    const stop = () => c.dead || c.jump !== null;
    // waits ms, counting down on screen; pausing holds it, and a skip or a jump ends it early
    const wait = (ms, i, j, phase) => new Promise((res) => { let left = ms; const skip = c.skip; const id = setInterval(() => { if (stop() || c.skip !== skip) { clearInterval(id); return res(); } if (!c.paused) left -= 200; setPos({ i, j, phase, left: Math.max(0, Math.ceil(left / 1000)) }); if (left <= 0) { clearInterval(id); res(); } }, 200); });
    const play = (url, i, j) => new Promise((res) => {
      const skip = c.skip; let ended = false; const fin = (dur) => { if (ended) return; ended = true; clearInterval(id); audio.onended = audio.onerror = null; res(dur); };
      audio.src = url; audio.onended = () => fin(audio.duration || 0); audio.onerror = () => fin(-1);
      const p = audio.play(); if (p && p.catch) p.catch(() => fin(-1));
      setPos({ i, j, phase: 'listen', left: 0 });
      const id = setInterval(() => { if (stop() || c.skip !== skip) { audio.pause(); fin(0); } else if (c.paused && !audio.paused) audio.pause(); else if (!c.paused && audio.paused && !ended && audio.currentTime > 0) audio.play().catch(() => {}); }, 200);
    });
    (async () => {
      let i = 0;
      while (i < steps.length && !c.dead) {
        const st = steps[i]; c.jump = null;
        chime(st.key === 'takbir' || st.key === 'salam');
        if (st.note && !stop()) await wait(2600 * opts.pace, i, 0, 'ready');
        for (let j = 0; j < st.parts.length && !stop(); j++) {
          const p = st.parts[j];
          const voiced = p.url && (opts.voice === 'all' || (opts.voice === 'some' && (p.kind === 'quran' || p.kind === 'takbir')));
          if (voiced) {
            const dur = await play(p.url, i, j);
            if (stop()) break;
            if (dur < 0) await wait(p.secs * 1000 * opts.pace, i, j, 'say'); // no connection for this line: leave time to say it
            else if (plan.repeat && dur > 0 && p.kind !== 'takbir') await wait((dur * 1.1 + 0.6) * 1000 * opts.pace, i, j, 'say');
            else if (p.kind === 'takbir') await wait(1400 * opts.pace, i, j, 'say');
          } else await wait(p.secs * 1000 * opts.pace, i, j, 'say');
        }
        if (c.dead) break;
        i = c.jump !== null ? Math.max(0, Math.min(steps.length - 1, c.jump)) : i + 1;
      }
      if (!c.dead) { chime(true); setDone(true); const k = plan.P[4]; if (k >= 0) { const s = getSettings(), day = todayKey(), cur = [...((s.prayed || {})[day] || [0, 0, 0, 0, 0])]; cur[k] = 1; setSettings({ prayed: { ...(s.prayed || {}), [day]: cur } }); } }
    })();
    return () => { c.dead = true; clearInterval(clock); document.removeEventListener('visibilitychange', vis); try { audio.pause(); audio.src = ''; } catch {} try { lock && lock.release(); } catch {} };
  }, []);
  const c = ctl.current;
  const togglePause = () => { c.paused = !c.paused; setPaused(c.paused); };
  if (done) { const left = opts.minutes * 60 - elapsed, k = plan.P[0];
    return html`<div class="coach-done panel win"><strong>${L('The prayer is complete.', 'ނަމާދު ނިމުނީ.')}</strong>
      <span class="muted">${L(`It took ${mmss(elapsed)}. May Allah accept it.`, `ހޭދަވީ ${mmss(elapsed)}. ﷲ ޤަބޫލުކުރައްވާށި.`)}</span>
      ${left > 150 && k !== 'sunnah' ? html`<a class="btn primary wide" href=${'#/guide/after-' + k}>${L('Now the words after the prayer', 'ދެން ނަމާދަށްފަހު ކިޔާ ޛިކުރު')}</a>` : html`<a class="btn primary wide" href="#/i/dua-istighfar-salam">${L('Say Astaghfirullah three times', 'ތިން ފަހަރު އަސްތަޣްފިރުﷲ ކިޔާ')}</a>`}
      <button class="btn wide" onClick=${onExit}>${L('Finish', 'ނިންމާ')}</button></div>`; }
  const st = steps[pos.i], p = st.parts[pos.j] || st.parts[0], prev = pos.i > 0 ? steps[pos.i - 1].pose : 'stand';
  const pose = p.pose || st.pose;
  return html`<div class="coach-run">
    <div class="coach-top"><span class="coach-rk">${L(`Rak'ah ${st.r} of ${plan.rakahs}`, `${plan.rakahs} ރަކުޢަތުގެ ތެރެއިން ${st.r}`)}</span><span class="muted num">${mmss(elapsed)}</span></div>
    <span class="bar"><i style=${{ width: ((pos.i + (pos.j + 1) / st.parts.length) / steps.length) * 100 + '%' }}></i></span>
    <div class="coach-fig"><${PrayerFigure} seq=${prev === pose ? [pose] : [prev, pose]} once /></div>
    <h2 class="coach-title">${st.title}${st.parts.length > 1 && st.parts[0].kind === 'quran' ? html` <span class="muted num">${pos.j + 1}/${st.parts.length}</span>` : ''}</h2>
    ${pos.phase === 'ready' && st.note ? html`<p class="coach-note">${st.note}</p>` : html`
      ${p.hint && html`<p class="coach-note">${p.hint}</p>`}
      <p class="ar coach-ar" lang="ar" dir="rtl">${p.ar}</p>
      ${p.tr && html`<p class="translit coach-tr">${p.tr}</p>`}
      <p class=${'coach-mean' + (isDv() ? ' dv' : '')}>${p.mean}</p>`}
    <p class=${'coach-phase ' + pos.phase} aria-live="polite">${paused ? L('Paused', 'މަޑުކޮށްފައި') : pos.phase === 'listen' ? L('Listen', 'އަޑުއަހާ') : pos.phase === 'say' ? html`${L('Now you say it', 'ދެން ތިބާ ކިޔާ')}${pos.left > 0 ? html` <span class="num">${pos.left}</span>` : ''}` : L('Get ready', 'ތައްޔާރުވޭ')}</p>
    <div class="coach-ctl">
      <button class="act" aria-label=${L('Back one step', 'އެއް ފިޔަވަޅު ފަހަތަށް')} onClick=${() => { c.jump = pos.i - 1; }}>‹</button>
      <button class="btn primary coach-pause" onClick=${togglePause}>${paused ? L('Continue', 'ކުރިއަށް ގެންދޭ') : L('Pause', 'މަޑުކުރޭ')}</button>
      <button class="act" aria-label=${L('Next line', 'ދެން އޮތް ބައި')} onClick=${() => { c.skip++; }}>›</button>
    </div>
    <button class="coach-stop" onClick=${onExit}>${L('Stop the guide', 'ގައިޑު ހުއްޓާލާ')}</button>
  </div>`;
}

export function CoachPage() {
  const s = useS();
  const st = { prayer: 'maghrib', minutes: 10, voice: 'all', pace: 1, repeat: true, qunut: true, short: false, ...(tools().coach || {}) };
  const set = (p) => saveTools({ coach: { ...st, ...p } });
  const [plan, setPlan] = useState(null);
  const [run, setRun] = useState(false);
  const [err, setErr] = useState(false);
  const pool = tools().course || [];
  const P = PRAYERS.find((p) => p[0] === st.prayer) || PRAYERS[3];
  const travelling = !!(s.travel && s.travel.on);
  const opts = { ...st, short: travelling && st.short, pool };
  useEffect(() => { let on = true; setPlan(null); setErr(false); buildPrayer(opts).then((p) => on && setPlan(p)).catch(() => on && setErr(true)); return () => { on = false; }; }, [st.prayer, st.minutes, st.voice, st.pace, st.repeat, st.qunut, opts.short, pool.join(), s.lang, s.reciter]);
  if (run && plan) return html`<div class="page tool coach"><${Runner} plan=${plan} opts=${opts} onExit=${() => setRun(false)} /></div>`;
  const seg = (key, list) => html`<div class="seg">${list.map(([v, en, dv]) => html`<button class=${st[key] === v ? 'on' : ''} onClick=${() => set({ [key]: v })}>${L(en, dv)}</button>`)}</div>`;
  return html`<div class="page tool coach"><a class="back" href="#/t">‹ ${L('Tools', 'ޓޫލްސް')}</a>
    <h1>${L('Prayer guide', 'ނަމާދުގެ ގައިޑު')}</h1>
    <p class="notice coach-rule">${L('This is a guide for learning. It is not an imam and you are not following it: you pray on your own and say every word yourself. The app says a line, then waits while you say it.', 'މިއީ ދަސްކުރުމަށް ބޭނުންކުރާ ގައިޑެކެވެ. މިއީ އިމާމެއް ނޫނެވެ. ތިބާ މިއަށް ތަބާވަނީއެއް ނޫނެވެ. ތިބާ ނަމާދުކުރަނީ އެކަނިއެވެ. ކޮންމެ ބަހެއް ކިޔަންވާނީ ތިބާ އަމިއްލައަށެވެ. އެޕުން ބައެއް ކިޔައިދިނުމަށްފަހު، ތިބާ ކިޔަންދެން މަޑުކުރާނެއެވެ.')}</p>
    <h2>${L('Which prayer?', 'ކޮން ނަމާދެއް؟')}</h2>
    <div class="chips coach-pr">${PRAYERS.map(([id, en, dv]) => html`<button class="chip" aria-pressed=${st.prayer === id} onClick=${() => set({ prayer: id })}>${L(en, dv)}</button>`)}</div>
    ${travelling && P[3] === 4 && html`<button class="chip coach-one" aria-pressed=${!!st.short} onClick=${() => set({ short: !st.short })}>${L('Shortened to two rak\'ahs (travelling)', 'ދެ ރަކުޢަތަށް ކުރުކޮށް (ދަތުރުމަތީ)')}</button>`}
    ${st.prayer === 'fajr' && html`<button class="chip coach-one" aria-pressed=${!!st.qunut} onClick=${() => set({ qunut: !st.qunut })}>${L('With the qunut in the second rak\'ah', 'ދެވަނަ ރަކުޢަތުގައި ޤުނޫތާއެކު')}</button>`}
    <h2>${L('How much time do you have?', 'ހުރީ ކިހާ ވަގުތެއް؟')}</h2>
    ${seg('minutes', [[5, '5 min', '5 މިނެޓު'], [10, '10 min', '10 މިނެޓު'], [15, '15 min', '15 މިނެޓު'], [20, '20 min', '20 މިނެޓު']])}
    <h2>${L('What should the app say aloud?', 'އެޕުން އަޑުން ކިޔަންވީ ކޮންބައެއް؟')}</h2>
    ${seg('voice', [['all', 'Everything', 'ހުރިހާ ބައެއް'], ['some', 'Surahs and Allahu akbar', 'ސޫރަތާއި ތަކްބީރު'], ['chime', 'Only a chime', 'ހަމައެކަނި ރިންގެއް']])}
    <h2>${L('Pace', 'ދުވެލި')}</h2>
    ${seg('pace', [[1.35, 'Slower', 'މަޑުން'], [1, 'Normal', 'އާދައިގެ'], [0.75, 'Faster', 'އަވަހަށް']])}
    ${st.voice !== 'chime' && html`<button class="chip coach-one" aria-pressed=${!!st.repeat} onClick=${() => set({ repeat: !st.repeat })}>${L('Wait after each line so I can repeat it', 'ކޮންމެ ބަޔަކަށްފަހު އަހަރެން ކިޔަންދެން މަޑުކުރޭ')}</button>`}
    <div class="panel coach-plan">${err ? html`<p>${L('Could not prepare the prayer. Check the connection and try again.', 'ނަމާދު ތައްޔާރެއް ނުކުރެވުނު. އިންޓަނެޓް ބަލާފައި އަލުން މަސައްކަތްކުރޭ.')}</p>` : !plan ? html`<p class="muted">${L('Preparing…', 'ތައްޔާރުކުރަނީ…')}</p>` : html`
      <div class="rline"><span>${L('Rak\'ahs', 'ރަކުޢަތް')}</span><strong class="num">${plan.rakahs}</strong></div>
      <div class="rline"><span>${L('Surahs chosen', 'ހޮވި ސޫރަތްތައް')}</span><strong>${plan.surahs.join(', ')}</strong></div>
      <div class="rline"><span>${L('The prayer will take about', 'ނަމާދަށް ހޭދަވާނެ ވަގުތު')}</span><strong class="num">${Math.max(1, Math.round(plan.secs / 60))} ${L('min', 'މިނެޓު')}</strong></div>
      ${plan.tight && html`<p class="muted small">${L('To fit your time, the app will not pause after each line. Recite along with it.', 'ވަގުތަށް ފެތޭނެހެން، ކޮންމެ ބަޔަކަށްފަހު މަޑެއް ނުކުރާނެއެވެ. އެޕާއެކު ކިޔަމުން ދާށެވެ.')}</p>`}
      ${plan.secs > st.minutes * 60 * 1.15 && html`<p class="muted small">${L('Even so, this prayer needs a little longer than the time you chose. A faster pace will shorten it.', 'އެހެންނަމަވެސް، މި ނަމާދަށް ހޮވި ވަގުތަށްވުރެ ކުޑަކޮށް ދިގު ވަގުތެއް ބޭނުންވެއެވެ. އަވަސް ދުވެއްޔެއް ހޮވުމުން ކުރުވާނެއެވެ.')}</p>`}
      <button class="btn primary wide" onClick=${() => { chime(true); setRun(true); }}>${L('Start', 'ފަށާ')}</button>`}</div>
    <p class="muted small">${pool.length >= 2 ? L(`Surahs are picked from the ${pool.length} you ticked in "Learn the short surahs".`, `ސޫރަތްތައް ހޮވަނީ "ކުރު ސޫރަތްތައް ދަސްކުރުން" ގައި ފާހަގަކުރި ${pool.length} ސޫރަތުގެ ތެރެއިންނެވެ.`) : L('Surahs are picked from the short ones at the end of the Quran.', 'ސޫރަތްތައް ހޮވަނީ ޤުރުއާނުގެ ފަހުކޮޅުގައިވާ ކުރު ސޫރަތްތަކުގެ ތެރެއިންނެވެ.')} <a href="#/t/course">${L('Choose the surahs I know', 'އަހަންނަށް ދަސް ސޫރަތްތައް ހޮވާ')}</a></p>
    <p class="muted small">${L('Make wudu first and put the phone where you can see it, on a stand in front of you. Keep the app open: it cannot run with the screen locked. The words of bowing, prostrating, the tashahhud and the salam have no recording yet, so the app shows them and waits.', 'ފުރަތަމަ ވުޟޫކޮށް، ފޯނު ފެންނަ ތަނެއްގައި ކުރިމަތީގައި ބަހައްޓާށެވެ. އެޕު ހުޅުވާފައި ބަހައްޓާށެވެ. ސްކްރީން ލޮކުވެފައި އޮންނައިރު މި ގައިޑެއް ނުހިނގާނެއެވެ. ރުކޫޢު، ސަޖިދަ، އައްތަޙިއްޔާތު އަދި ސަލާމުގެ ބަސްތަކުގެ ރެކޯޑިންގެއް އަދި ނެތުމުން، އެ ބަސްތައް ދައްކައި މަޑުކުރާނެއެވެ.')}</p>
  </div>`;
}
