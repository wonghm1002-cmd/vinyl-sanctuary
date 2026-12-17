const USER_LIB_KEY = 'VINYL_LIB_V2';
const OVERRIDE_KEY = 'VINYL_OVERRIDES_V2';
const PREF_KEY = 'VINYL_PREFS_V2';

const COVER_DIR = './assets/covers';

function localRecord(id, band, album, year, finish, appleUrl, extra = {}) {
  return {
    id,
    band,
    album,
    year,
    finish,
    appleUrl,
    cover: `${COVER_DIR}/${id}.jpg`,
    thumb: `${COVER_DIR}/${id}_s.jpg`,
    remote: false,
    ...extra
  };
}

// 12 張真實官方專輯（封面取自 Apple Music 香港官方資料庫，已內置本機免連線載入）
const AM = 'https://music.apple.com/hk/album';

export const DEFAULT_RECORDS = [
  localRecord('1583189438', 'my little airport', 'Sabina之淚', '2021', 1, `${AM}/sabina%E4%B9%8B%E6%B7%9A/1583189438`),
  localRecord('1541142415', 'my little airport', '介乎法國與旺角的詩意', '2009', 0, `${AM}/%E4%BB%8B%E4%B9%8E%E6%B3%95%E5%9C%8B%E8%88%87%E6%97%BA%E8%A7%92%E7%9A%84%E8%A9%A9%E6%84%8F/1541142415`),
  localRecord('1542351618', 'my little airport', '寂寞的星期五', '2012', 1, `${AM}/%E5%AF%82%E5%AF%9E%E7%9A%84%E6%98%9F%E6%9C%9F%E4%BA%94/1542351618`),
  localRecord('1814210280', '溫蒂漫步 Wendy Wander', 'Spring Spring', '2020', 2, `${AM}/spring-spring/1814210280`),
  localRecord('1814210476', '溫蒂漫步 Wendy Wander', 'Midnight Blue', '2023', 2, `${AM}/midnight-blue/1814210476`),
  localRecord('6812990687', '溫蒂漫步 Wendy Wander', 'The House Of', '2026', 3, `${AM}/the-house-of/6812990687`),
  localRecord('1802208393', '好樂團 GoodBand', '在遊蕩的路上學會寬容', '2022', 3, `${AM}/%E5%9C%A8%E9%81%8A%E8%95%A9%E7%9A%84%E8%B7%AF%E4%B8%8A%E5%AD%B8%E6%9C%83%E5%AF%AC%E5%AE%B9/1802208393`),
  localRecord('1814209598', '好樂團 GoodBand', '至少我想感同你的身受 EP', '2019', 3, `${AM}/%E8%87%B3%E5%B0%91%E6%88%91%E6%83%B3%E6%84%9F%E5%90%8C%E4%BD%A0%E7%9A%84%E8%BA%AB%E5%8F%97-ep/1814209598`),
  localRecord('1800790440', '好樂團 GoodBand', '把悲傷留在這裡 EP', '2018', 0, `${AM}/%E6%8A%8A%E6%82%B2%E5%82%B7%E7%95%99%E5%9C%A8%E9%80%99%E8%A3%A1-ep/1800790440`),
  localRecord('1752999086', '落日飛車 Sunset Rollercoaster', 'SOFT STORM', '2020', 2, `${AM}/soft-storm/1752999086`),
  localRecord('1679883738', '草東沒有派對', '瓦合', '2023', 0, `${AM}/%E7%93%A6%E5%90%88/1679883738`),
  localRecord('1712622994', '椅子樂團 The Chairs', 'The Great Escape Of Our Time', '2023', 1, `${AM}/the-great-escape-of-our-time/1712622994`)
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 儲存空間滿或私隱模式：忽略即可
  }
}

export function loadLibrary(youtubePresets = {}) {
  const overrides = readJson(OVERRIDE_KEY, {});
  const userRecords = readJson(USER_LIB_KEY, []);
  const all = [...DEFAULT_RECORDS.map((r) => ({ ...r })), ...userRecords.map((r) => ({ ...r }))];
  return all.map((rec) => {
    const preset = youtubePresets[rec.id] || null;
    const ov = overrides[rec.id] || {};
    return {
      ...rec,
      youtube: ov.youtube || preset,
      appleUrl: ov.appleUrl || rec.appleUrl
    };
  });
}

export function saveUserRecord(rec) {
  const list = readJson(USER_LIB_KEY, []);
  if (list.some((r) => r.id === rec.id)) return;
  const { youtube, ...plain } = rec;
  list.push(plain);
  writeJson(USER_LIB_KEY, list);
}

export function removeUserRecord(id) {
  const list = readJson(USER_LIB_KEY, []).filter((r) => r.id !== id);
  writeJson(USER_LIB_KEY, list);
}

export function setOverride(id, patch) {
  const all = readJson(OVERRIDE_KEY, {});
  all[id] = { ...(all[id] || {}), ...patch };
  writeJson(OVERRIDE_KEY, all);
}

export function loadPrefs() {
  return readJson(PREF_KEY, {});
}

export function savePref(key, value) {
  const prefs = readJson(PREF_KEY, {});
  prefs[key] = value;
  writeJson(PREF_KEY, prefs);
}

function hashFinish(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 4;
}

function cleanTitle(name) {
  return String(name || '').replace(/\s*-\s*(Single|EP)$/i, ' $1').trim();
}

function itunesToRecord(a) {
  const id = String(a.collectionId);
  const art = a.artworkUrl100 || '';
  return {
    id,
    band: a.artistName,
    album: cleanTitle(a.collectionName),
    year: (a.releaseDate || '').slice(0, 4),
    finish: hashFinish(id),
    appleUrl: String(a.collectionViewUrl || '').split('?')[0],
    cover: art.replace('100x100bb', '1000x1000bb'),
    thumb: art.replace('100x100bb', '320x320bb'),
    remote: true
  };
}

export async function searchAlbums(term, limit = 24) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=hk&media=music&entity=album&limit=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('search failed');
  const data = await res.json();
  return (data.results || []).filter((a) => a.collectionId && a.artworkUrl100).map(itunesToRecord);
}

export function toAppleEmbedUrl(rawUrl) {
  if (!rawUrl || !/apple\.com/.test(rawUrl)) return '';
  let url = rawUrl.trim().replace(/^http:/, 'https:');
  url = url.replace('https://music.apple.com', 'https://embed.music.apple.com');
  url = url.split('?')[0];
  return `${url}?theme=dark`;
}

// 接受 youtube.com / youtu.be / music.youtube.com 連結，或 11 位影片 ID
export function parseYouTube(input) {
  const text = String(input || '').trim();
  if (!text) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return { video: text };
  try {
    const u = new URL(text);
    const list = u.searchParams.get('list');
    let video = u.searchParams.get('v');
    if (u.hostname === 'youtu.be') video = u.pathname.slice(1, 12);
    if (u.pathname.startsWith('/embed/') && u.pathname.length > 7) video = u.pathname.split('/')[2];
    if (list && !/^RD/.test(list)) return { list, video: video || null };
    if (video) return { video };
  } catch {
    // 不是有效網址
  }
  return null;
}
