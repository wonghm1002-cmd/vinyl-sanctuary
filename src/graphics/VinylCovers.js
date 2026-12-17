import * as THREE from 'three';

const coverCache = new Map();
const MAX_CACHE = 6;

export function loadImageAsync(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function hashHue(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return h % 360;
}

// 封面載入失敗時，用樂團名首字＋漸層做備用封面（唔會出現空白）
function createFallbackCover(rec) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const hue = hashHue(rec.id || rec.band);
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, `hsl(${hue}, 45%, 18%)`);
  g.addColorStop(1, `hsl(${(hue + 50) % 360}, 60%, 46%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '700 220px "Noto Serif TC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(rec.band || '♪').charAt(0), 256, 270);
  return c;
}

function makeTexture(source, anisotropy) {
  const tex = new THREE.Texture(source);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export async function loadCoverTexture(rec, anisotropy = 4, keepId = '') {
  const cached = coverCache.get(rec.id);
  if (cached) return cached;
  let img = await loadImageAsync(rec.cover);
  if (!img) img = await loadImageAsync(rec.thumb);
  const source = img || createFallbackCover(rec);
  const entry = { texture: makeTexture(source, anisotropy), image: source };
  coverCache.set(rec.id, entry);

  // 只保留最近用過嘅幾張大圖，慳電視／手機記憶體
  if (coverCache.size > MAX_CACHE) {
    for (const [key, value] of coverCache) {
      if (key !== rec.id && key !== keepId) {
        value.texture.dispose();
        coverCache.delete(key);
        break;
      }
    }
  }
  return entry;
}

export async function loadThumbTexture(rec) {
  let img = await loadImageAsync(rec.thumb);
  if (!img) img = await loadImageAsync(rec.cover);
  return makeTexture(img || createFallbackCover(rec), 2);
}

export async function loadWoodTexture() {
  const img = await loadImageAsync('./assets/wood_walnut.jpg');
  let source = img;
  if (!source) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a3120';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(28,16,9,0.28)' : 'rgba(110,76,48,0.16)';
      ctx.fillRect(0, y, 512, 2);
    }
    source = c;
  }
  const tex = new THREE.Texture(source);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
