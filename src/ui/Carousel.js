import { setIcon } from './Icons.js';

// 底部唱片櫃：一排專輯封面縮圖，點擊即換碟（電視遙控／觸控／滑鼠都方便）
export class Carousel {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('carousel');
    this.chips = [];
  }

  render(records, currentIndex) {
    this.el.innerHTML = '';
    this.chips = records.map((rec, i) => {
      const btn = document.createElement('button');
      btn.className = 'cover-chip';
      btn.title = `${rec.band}｜${rec.album}`;
      btn.setAttribute('aria-label', `${rec.band} ${rec.album}`);
      const img = document.createElement('img');
      img.src = rec.thumb;
      img.alt = rec.album;
      img.draggable = false;
      btn.appendChild(img);
      btn.addEventListener('click', () => this.app.selectRecord(i, { userInitiated: true }));
      this.el.appendChild(btn);
      return btn;
    });

    const add = document.createElement('button');
    add.className = 'cover-chip add';
    add.title = '搜尋並加入更多專輯';
    add.setAttribute('aria-label', '搜尋並加入更多專輯');
    setIcon(add, 'plus');
    add.addEventListener('click', () => this.app.search.open());
    this.el.appendChild(add);

    this.setActive(currentIndex, false);
  }

  setActive(index, smooth = true) {
    this.chips.forEach((chip, i) => chip.classList.toggle('active', i === index));
    const chip = this.chips[index];
    if (!chip) return;
    const target = chip.offsetLeft - (this.el.clientWidth - chip.offsetWidth) / 2;
    if (typeof this.el.scrollTo === 'function') {
      this.el.scrollTo({ left: Math.max(0, target), behavior: smooth ? 'smooth' : 'auto' });
    } else {
      this.el.scrollLeft = Math.max(0, target);
    }
  }
}
