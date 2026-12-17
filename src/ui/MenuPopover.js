// 設定選單：分段按鈕（seg）＋開關（switch），狀態由 app.getSetting / app.applySetting 管理
export class MenuPopover {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('menu-popover');

    this.el.querySelectorAll('.seg').forEach((seg) => {
      const key = seg.dataset.seg;
      seg.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          app.applySetting(key, btn.dataset.value);
          this.sync();
        });
      });
    });

    this.el.querySelectorAll('.switch').forEach((sw) => {
      sw.addEventListener('click', () => {
        const key = sw.dataset.toggle;
        app.applySetting(key, sw.getAttribute('aria-pressed') !== 'true');
        this.sync();
      });
    });

    document.addEventListener('pointerdown', (e) => {
      if (!this.isOpen()) return;
      if (this.el.contains(e.target) || e.target.closest('#btn-menu')) return;
      this.close();
    });
  }

  isOpen() {
    return !this.el.classList.contains('hidden');
  }

  open() {
    this.sync();
    this.el.classList.remove('hidden');
    document.getElementById('btn-menu')?.classList.add('active');
  }

  close() {
    this.el.classList.add('hidden');
    document.getElementById('btn-menu')?.classList.remove('active');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  sync() {
    this.el.querySelectorAll('.seg').forEach((seg) => {
      const current = String(this.app.getSetting(seg.dataset.seg));
      seg.querySelectorAll('button').forEach((btn) => btn.classList.toggle('on', btn.dataset.value === current));
    });
    this.el.querySelectorAll('.switch').forEach((sw) => {
      sw.setAttribute('aria-pressed', this.app.getSetting(sw.dataset.toggle) ? 'true' : 'false');
    });
  }
}
