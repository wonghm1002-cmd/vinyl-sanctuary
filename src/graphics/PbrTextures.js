import * as THREE from 'three';

function repeatTex(canvas, rx = 1, ry = 1, isColor = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 由真實胡桃木相片即時抽出對位凹凸（bump）同粗糙度（roughness）貼圖
export function createWoodPbrMaps(woodTexture, rx = 1, ry = 1) {
  const img = woodTexture?.image;
  const w = 512;
  const h = 512;
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  bumpCanvas.width = roughCanvas.width = w;
  bumpCanvas.height = roughCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  if (img) {
    bCtx.drawImage(img, 0, 0, w, h);
    const data = bCtx.getImageData(0, 0, w, h);
    const bOut = bCtx.createImageData(w, h);
    const rOut = rCtx.createImageData(w, h);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      // 深色木紋孔洞凹落去、亮部木紋微微隆起
      const bump = Math.max(0, Math.min(255, Math.round((lum - 0.15) * 1.45 * 255)));
      // 深孔位較啞面 (rough ~0.78)，木面光漆位較滑 (rough ~0.34)
      const rough = Math.max(70, Math.min(220, Math.round((0.82 - lum * 0.44) * 255)));
      bOut.data[i] = bOut.data[i + 1] = bOut.data[i + 2] = bump;
      bOut.data[i + 3] = 255;
      rOut.data[i] = rOut.data[i + 1] = rOut.data[i + 2] = rough;
      rOut.data[i + 3] = 255;
    }
    bCtx.putImageData(bOut, 0, 0);
    rCtx.putImageData(rOut, 0, 0);
  } else {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, w, h);
    rCtx.fillStyle = '#8a8a8a';
    rCtx.fillRect(0, 0, w, h);
  }

  return {
    bumpMap: repeatTex(bumpCanvas, rx, ry, false),
    roughnessMap: repeatTex(roughCanvas, rx, ry, false)
  };
}

// 拉絲金屬微紋貼圖（鋁合金轉盤、黃銅唱臂與燈罩）
export function createBrushedMetalMaps() {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const v = 105 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, w, 1);
  }
  const tex = repeatTex(c, 3, 3, false);
  return { bumpMap: tex, roughnessMap: tex };
}

// 實體黑膠紙板封套＋透明保護膠套微皺紋
export function createSleeveMaps() {
  const w = 256;
  const h = 256;
  const rough = document.createElement('canvas');
  rough.width = w;
  rough.height = h;
  const rCtx = rough.getContext('2d');
  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 0, w, h);

  // 細微紙板纖維顆粒
  const img = rCtx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 135 + Math.floor((Math.random() - 0.5) * 34);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = n;
    img.data[i + 3] = 255;
  }
  rCtx.putImageData(img, 0, 0);

  // 透明保護套斜角微反光折痕
  const g = rCtx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0.0, 'rgba(65,65,65,0.22)');
  g.addColorStop(0.45, 'rgba(210,210,210,0.08)');
  g.addColorStop(0.52, 'rgba(50,50,50,0.25)');
  g.addColorStop(1.0, 'rgba(180,180,180,0.12)');
  rCtx.fillStyle = g;
  rCtx.fillRect(0, 0, w, h);

  // 邊緣輕微紙套壓邊
  rCtx.strokeStyle = 'rgba(220,220,220,0.35)';
  rCtx.lineWidth = 6;
  rCtx.strokeRect(3, 3, w - 6, h - 6);

  const tex = new THREE.CanvasTexture(rough);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return { roughnessMap: tex, bumpMap: tex };
}

// 軟邊接觸陰影貼片（消除物件「浮喺枱面」嘅假感）
export function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0.0, 'rgba(0,0,0,0.88)');
  g.addColorStop(0.48, 'rgba(0,0,0,0.52)');
  g.addColorStop(0.78, 'rgba(0,0,0,0.16)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// 濃縮咖啡油脂 Crema＋拉花奶泡貼圖
export function createLatteArtTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const bg = ctx.createRadialGradient(128, 128, 18, 128, 128, 126);
  bg.addColorStop(0.0, '#5a351d');
  bg.addColorStop(0.65, '#3b2010');
  bg.addColorStop(0.92, '#281409');
  bg.addColorStop(1.0, '#1a0c05');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // 柔和心形奶泡拉花
  ctx.save();
  ctx.translate(128, 134);
  ctx.fillStyle = 'rgba(238, 222, 198, 0.84)';
  ctx.filter = 'blur(2.5px)';
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.bezierCurveTo(-48, 6, -54, -36, -22, -44);
  ctx.bezierCurveTo(-8, -48, 0, -34, 0, -24);
  ctx.bezierCurveTo(0, -34, 8, -48, 22, -44);
  ctx.bezierCurveTo(54, -36, 48, 6, 0, 34);
  ctx.fill();

  // 內層咖啡拉絲
  ctx.fillStyle = 'rgba(92, 54, 28, 0.55)';
  ctx.beginPath();
  ctx.arc(0, -14, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
