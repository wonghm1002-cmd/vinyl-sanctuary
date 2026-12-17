import { toAppleEmbedUrl, parseYouTube, setOverride } from '../data/Library.js';
import { YouTubeBridge } from '../audio/YouTubeBridge.js';

// 右側音樂來源抽屜：Apple Music / YouTube(Premium) / 本機檔案
// 收摺抽屜時音樂照常背景播放，畫面還原純淨 3D 黑膠
export class PlayerPanel {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('player-panel');
    this.tabs = [...document.querySelectorAll('[data-source-tab]')];
    this.sections = [...document.querySelectorAll('[data-source-section]')];
    this.appleFrame = document.getElementById('apple-iframe');
    this.appleLoadedFor = '';
    this.ytStatus = document.getElementById('yt-status');
    this.activeSource = app.prefs.source || 'apple';
    this.currentRecord = null;

    this.yt = new YouTubeBridge('yt-player', {
      onPlayState: (playing) => {
        if (this.activeSource === 'youtube') app.onExternalPlayState(playing);
      },
      onTitle: (title) => app.setTrackLabel(title),
      onError: (code) => this._onYouTubeError(code)
    });

    this._bind();
    this.showSource(this.activeSource, false);
  }

  _bind() {
    this.tabs.forEach((tab) => tab.addEventListener('click', () => this.showSource(tab.dataset.sourceTab, true)));
    document.getElementById('btn-close-panel')?.addEventListener('click', () => this.close());

    document.getElementById('btn-load-apple')?.addEventListener('click', () => this._submitApple());
    document.getElementById('input-apple-url')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._submitApple();
    });

    document.getElementById('btn-load-yt')?.addEventListener('click', () => this._submitYouTube());
    document.getElementById('input-yt-url')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._submitYouTube();
    });

    document.getElementById('btn-pick-audio')?.addEventListener('click', () => document.getElementById('input-audio')?.click());
    document.getElementById('input-audio')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this.app.playLocalFile(file);
    });
  }

  isOpen() {
    return !this.el.classList.contains('collapsed');
  }

  open(source) {
    if (source) this.showSource(source, true);
    this.el.classList.remove('collapsed');
    document.body.classList.add('panel-open');
    document.getElementById('btn-panel')?.classList.add('active');
  }

  close() {
    this.el.classList.add('collapsed');
    document.body.classList.remove('panel-open');
    document.getElementById('btn-panel')?.classList.remove('active');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  showSource(source, remember) {
    this.activeSource = source;
    if (remember) this.app.savePref('source', source);
    this.tabs.forEach((t) => t.classList.toggle('active', t.dataset.sourceTab === source));
    this.sections.forEach((s) => s.classList.toggle('active', s.dataset.sourceSection === source));
    if (this.currentRecord) this._syncSource(this.currentRecord, false);
  }

  // 切換唱片時：同步更新目前分頁嘅專輯／歌單
  setRecord(rec, userInitiated) {
    this.currentRecord = rec;
    this._updateOpenLinks(rec);
    this._syncSource(rec, userInitiated);
  }

  _updateOpenLinks(rec) {
    const apple = document.getElementById('apple-open');
    if (apple) apple.href = rec.appleUrl || '#';
    const yt = document.getElementById('yt-open');
    if (yt) {
      const s = rec.youtube;
      yt.href = s?.list ? `https://www.youtube.com/playlist?list=${s.list}` : s?.video ? `https://www.youtube.com/watch?v=${s.video}` : 'https://www.youtube.com/';
    }
  }

  _syncSource(rec, userInitiated) {
    if (this.activeSource === 'apple') {
      const src = toAppleEmbedUrl(rec.appleUrl);
      if (src && this.appleLoadedFor !== src) {
        this.appleFrame.src = src;
        this.appleLoadedFor = src;
      }
    } else if (this.activeSource === 'youtube') {
      this._loadYouTube(rec, userInitiated);
    }
  }

  _loadYouTube(rec, autoplay) {
    if (!rec.youtube) {
      this._setYtStatus('呢張碟未有預設 YouTube 歌單，請貼上你自己嘅 YouTube 歌單／影片連結 ↓');
      return;
    }
    this._setYtStatus('');
    this.yt.load(rec.youtube, Boolean(autoplay));
  }

  _setYtStatus(text) {
    if (this.ytStatus) {
      this.ytStatus.textContent = text;
      this.ytStatus.classList.toggle('visible', Boolean(text));
    }
  }

  _onYouTubeError(code) {
    if (code === 101 || code === 150 || code === 153) {
      this._setYtStatus('呢個影片／歌單唔允許內嵌播放，請貼上另一條 YouTube 連結，或改用 Apple Music 分頁。');
    } else if (code === 100) {
      this._setYtStatus('搵唔到呢個影片／歌單（可能已被移除或設為私人）。');
    } else {
      this._setYtStatus('YouTube 暫時播放唔到，請稍後再試或改用其他連結。');
    }
  }

  _submitApple() {
    const input = document.getElementById('input-apple-url');
    const raw = input?.value?.trim() || '';
    const src = toAppleEmbedUrl(raw);
    const rec = this.currentRecord;
    if (!src || !rec) {
      this.app.toast('請貼上 music.apple.com 嘅專輯或歌單連結');
      return;
    }
    rec.appleUrl = raw.split('?')[0];
    setOverride(rec.id, { appleUrl: rec.appleUrl });
    this.appleFrame.src = src;
    this.appleLoadedFor = src;
    input.value = '';
    this.app.toast('已載入你嘅 Apple Music 連結，並記低喺呢張碟');
  }

  _submitYouTube() {
    const input = document.getElementById('input-yt-url');
    const parsed = parseYouTube(input?.value || '');
    const rec = this.currentRecord;
    if (!parsed || !rec) {
      this.app.toast('請貼上 youtube.com 歌單或影片連結');
      return;
    }
    const source = parsed.list ? { list: parsed.list } : { video: parsed.video };
    rec.youtube = source;
    setOverride(rec.id, { youtube: source });
    this._setYtStatus('');
    this.yt.load(source, true);
    input.value = '';
    this.app.toast('已載入 YouTube，並記低喺呢張碟');
  }

  // 電視／鍵盤上一首、下一首、播放暫停（YouTube 分頁時直接控制播放器）
  controlYouTube(action) {
    if (this.activeSource !== 'youtube' || !this.currentRecord?.youtube) return false;
    if (action === 'toggle') return this.yt.togglePlayback();
    if (action === 'next') { this.yt.next(); return true; }
    if (action === 'prev') { this.yt.previous(); return true; }
    return false;
  }

  stopExternal() {
    this.yt.stop();
  }
}
