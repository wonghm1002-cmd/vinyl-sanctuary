import { searchAlbums } from '../data/Library.js';

const QUICK_CHIPS = [
  'my little airport', '溫蒂漫步', '好樂團', '落日飛車', '告五人', '椅子樂團',
  '草東沒有派對', '陳綺貞', '山下達郎', 'Mac DeMarco', 'Cigarettes After Sex', 'Beach House'
];

// 搜尋 Apple Music 官方專輯資料庫：自動抓高清封面＋專輯連結，一撳加入唱片櫃
export class SearchOverlay {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('search-overlay');
    this.input = document.getElementById('search-input');
    this.statusEl = document.getElementById('search-status');
    this.resultsEl = document.getElementById('search-results');
    this.chipsEl = document.getElementById('search-chips');
    this.busy = false;

    QUICK_CHIPS.forEach((term) => {
      const chip = document.createElement('button');
      chip.className = 'pill-btn';
      chip.textContent = term;
      chip.addEventListener('click', () => {
        this.input.value = term;
        this.run();
      });
      this.chipsEl.appendChild(chip);
    });

    document.getElementById('btn-do-search')?.addEventListener('click', () => this.run());
    document.getElementById('btn-close-search')?.addEventListener('click', () => this.close());
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.run();
      if (e.key === 'Escape') this.close();
    });
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });
  }

  isOpen() {
    return !this.el.classList.contains('hidden');
  }

  open() {
    this.el.classList.remove('hidden');
    setTimeout(() => this.input.focus(), 30);
  }

  close() {
    this.el.classList.add('hidden');
    this.input.blur();
  }

  async run() {
    const term = this.input.value.trim();
    if (!term || this.busy) return;
    this.busy = true;
    this.statusEl.textContent = `搜尋「${term}」中…`;
    this.resultsEl.innerHTML = '';
    try {
      const results = await searchAlbums(term);
      if (!results.length) {
        this.statusEl.textContent = '搵唔到相關專輯，試下用英文或樂團全名再搜尋。';
      } else {
        this.statusEl.textContent = `搵到 ${results.length} 張專輯，撳一張即加入唱片櫃並播放：`;
        this._render(results);
      }
    } catch {
      this.statusEl.textContent = '連唔到 Apple Music 資料庫，請檢查網絡後再試。';
    }
    this.busy = false;
  }

  _render(results) {
    results.forEach((rec) => {
      const card = document.createElement('button');
      card.className = 'result-card';
      const img = document.createElement('img');
      img.src = rec.thumb;
      img.alt = rec.album;
      const album = document.createElement('div');
      album.className = 'r-album';
      album.textContent = rec.album;
      const band = document.createElement('div');
      band.className = 'r-band';
      band.textContent = rec.year ? `${rec.band}　${rec.year}` : rec.band;
      card.appendChild(img);
      card.appendChild(album);
      card.appendChild(band);
      card.addEventListener('click', () => {
        this.close();
        this.app.addRecord(rec);
      });
      this.resultsEl.appendChild(card);
    });
  }
}
