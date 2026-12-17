import * as THREE from 'three';

const DAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export class Hud {
  constructor() {
    this.timeEl = document.getElementById('clock-time');
    this.dateEl = document.getElementById('clock-date');
    this.clockBlock = document.getElementById('clock-block');
    this.bandEl = document.getElementById('band-title');
    this.albumEl = document.getElementById('album-title');
    this.trackEl = document.getElementById('track-title');
    this.statusEl = document.getElementById('plaque-status');
    this.toastEl = document.getElementById('toast');
    this.toastTimer = null;
    this._tick();
    setInterval(() => this._tick(), 1000);
  }

  _tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    if (this.timeEl) this.timeEl.textContent = `${hh}:${mm}`;
    if (this.dateEl) this.dateEl.textContent = `${now.getMonth() + 1} 月 ${now.getDate()} 日　${DAYS[now.getDay()]}`;
  }

  setClockVisible(visible) {
    this.clockBlock?.classList.toggle('off', !visible);
  }

  setPlaque(rec) {
    if (this.bandEl) this.bandEl.textContent = rec.band;
    if (this.albumEl) this.albumEl.textContent = rec.year ? `${rec.album}　${rec.year}` : rec.album;
    this.setTrack('');
  }

  setTrack(text) {
    if (this.trackEl) this.trackEl.textContent = text ? `♪ ${text}` : '';
  }

  setStatus(isPlaying, rpm) {
    const label = rpm >= 40 ? '45 RPM' : '33⅓ RPM';
    if (this.statusEl) this.statusEl.textContent = isPlaying ? `NOW SPINNING ・ ${label}` : `PAUSED ・ ${label}`;
  }

  // 介面主題色跟住專輯封面變色
  setAccent(color) {
    const hsl = { h: 0, s: 0, l: 0 };
    color.getHSL(hsl);
    const ui = new THREE.Color().setHSL(hsl.h, Math.max(0.42, Math.min(0.85, hsl.s)), Math.max(0.64, Math.min(0.78, hsl.l + 0.2)));
    const r = Math.round(ui.r * 255);
    const g = Math.round(ui.g * 255);
    const b = Math.round(ui.b * 255);
    const root = document.documentElement.style;
    root.setProperty('--accent', `rgb(${r}, ${g}, ${b})`);
    root.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.22)`);
    root.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.5)`);
  }

  toast(text, ms = 2800) {
    if (!this.toastEl) return;
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
}

// 閒置幾秒自動隱藏所有按鈕與滑鼠游標，剩返純淨 3D 黑膠＋時鐘（適合做桌面／電視氛圍畫面）
export class IdleWatcher {
  constructor(isBusy, delayMs = 4500) {
    this.isBusy = isBusy;
    this.delay = delayMs;
    this.timer = null;
    this.lastX = -1;
    this.lastY = -1;
    const wake = () => this.wake();
    window.addEventListener('mousemove', (e) => {
      if (Math.abs(e.clientX - this.lastX) + Math.abs(e.clientY - this.lastY) < 3) return;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      wake();
    });
    ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((evt) => window.addEventListener(evt, wake, { passive: true }));
    this.wake();
  }

  wake() {
    document.body.classList.remove('idle');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.isBusy()) {
        this.wake();
        return;
      }
      document.body.classList.add('idle');
    }, this.delay);
  }
}
