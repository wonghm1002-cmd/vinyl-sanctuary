import * as THREE from 'three';

export function extractPaletteFromImage(imageEl) {
  const fallback = {
    primary: new THREE.Color('#ff9d5c'),
    secondary: new THREE.Color('#5ec8ff')
  };
  if (!imageEl) return fallback;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(imageEl, 0, 0, 32, 32);
    const data = ctx.getImageData(0, 0, 32, 32).data;

    let bestPrimary = { score: -1, r: 235, g: 165, b: 95 };
    let bestSecondary = { score: -1, r: 100, g: 185, b: 245 };

    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (max + min) / 510;
      const sat = max === 0 ? 0 : (max - min) / max;

      if (lum < 0.14 || lum > 0.92) continue;
      const score = sat * 1.6 + (1 - Math.abs(lum - 0.55));
      if (score > bestPrimary.score) {
        bestPrimary = { score, r, g, b };
      }
    }

    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (max + min) / 510;
      const sat = max === 0 ? 0 : (max - min) / max;
      if (lum < 0.14 || lum > 0.92) continue;

      const dist = Math.hypot(r - bestPrimary.r, g - bestPrimary.g, b - bestPrimary.b) / 441;
      const score = sat * 1.2 + dist * 1.8;
      if (score > bestSecondary.score) {
        bestSecondary = { score, r, g, b };
      }
    }

    return {
      primary: new THREE.Color(bestPrimary.r / 255, bestPrimary.g / 255, bestPrimary.b / 255),
      secondary: new THREE.Color(bestSecondary.r / 255, bestSecondary.g / 255, bestSecondary.b / 255)
    };
  } catch {
    return fallback;
  }
}
