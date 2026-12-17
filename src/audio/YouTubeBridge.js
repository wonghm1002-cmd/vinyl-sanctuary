// YouTube IFrame Player API 封裝：
// - 只在用戶開啟 YouTube 分頁時才載入（慳電視瀏覽器資源）
// - 播放狀態會同步控制 3D 黑膠唱盤（播放＝轉、暫停＝停）
// - 登入咗 YouTube Premium 嘅瀏覽器，內嵌播放同樣免廣告
let apiPromise = null;

function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => {
      apiPromise = null;
      reject(new Error('YouTube API 載入失敗'));
    };
    document.head.appendChild(tag);
  });
  return apiPromise;
}

export class YouTubeBridge {
  constructor(containerId, handlers = {}) {
    this.containerId = containerId;
    this.handlers = handlers;
    this.player = null;
    this.ready = false;
    this.pending = null;
    this.playing = false;
    this.creating = null;
    this.currentKey = '';
  }

  async ensurePlayer() {
    if (this.player) return this.player;
    if (this.creating) return this.creating;
    this.creating = loadYouTubeApi().then((YT) => new Promise((resolve) => {
      const playerVars = { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, fs: 1 };
      if (/^https?:$/.test(location.protocol)) playerVars.origin = location.origin;
      this.player = new YT.Player(this.containerId, {
        width: '100%',
        height: '100%',
        playerVars,
        events: {
          onReady: () => {
            this.ready = true;
            if (this.pending) {
              const { source, autoplay } = this.pending;
              this.pending = null;
              this._apply(source, autoplay);
            }
            resolve(this.player);
          },
          onStateChange: (e) => this._onState(e.data),
          onError: (e) => this.handlers.onError?.(e.data)
        }
      });
    }));
    return this.creating;
  }

  _onState(state) {
    // 1 = 播放中, 2 = 暫停, 0 = 完結, 3 = 緩衝
    if (state === 1) {
      this.playing = true;
      this.handlers.onPlayState?.(true);
      this._reportTitle();
    } else if (state === 2 || state === 0) {
      this.playing = false;
      this.handlers.onPlayState?.(false);
    }
  }

  _reportTitle() {
    try {
      const data = this.player.getVideoData?.();
      if (data?.title) this.handlers.onTitle?.(data.title);
    } catch {
      // 忽略
    }
  }

  _apply(source, autoplay) {
    if (!this.player || !source) return;
    try {
      if (source.list) {
        const cfg = { list: source.list, listType: 'playlist', index: 0 };
        if (autoplay) this.player.loadPlaylist(cfg);
        else this.player.cuePlaylist(cfg);
      } else if (source.video) {
        if (autoplay) this.player.loadVideoById(source.video);
        else this.player.cueVideoById(source.video);
      }
    } catch {
      this.handlers.onError?.(-1);
    }
  }

  _vid() {
    try {
      return this.player?.getVideoData?.()?.video_id || '';
    } catch {
      return '';
    }
  }

  // 切換歌單後如果播放器原封不動（個別瀏覽器會發生），自動重建一次
  async _verifySwitch(source, autoplay, prevVid, prevKey, key) {
    await new Promise((resolve) => setTimeout(resolve, 2800));
    if (this.pending || this.currentKey !== key) return;
    if (prevKey && prevKey !== key && prevVid && this._vid() === prevVid) {
      this._recreate(source, autoplay);
    }
  }

  _recreate(source, autoplay) {
    try { this.player?.destroy?.(); } catch { /* 忽略 */ }
    this.player = null;
    this.ready = false;
    this.creating = null;
    this.playing = false;
    const frame = document.querySelector('.yt-frame');
    if (frame && !document.getElementById(this.containerId)) {
      const div = document.createElement('div');
      div.id = this.containerId;
      frame.appendChild(div);
    }
    this.pending = null;
    this.currentKey = '';
    this.load(source, autoplay, true);
  }

  async load(source, autoplay = false, isRetry = false) {
    if (!source) return;
    const key = source.list ? `L:${source.list}` : `V:${source.video}`;
    const prevKey = this.currentKey;
    this.currentKey = key;
    await this.ensurePlayer();
    if (!this.ready) {
      this.pending = { source, autoplay };
      return;
    }
    const prevVid = this._vid();
    this._apply(source, autoplay);
    if (!isRetry) this._verifySwitch(source, autoplay, prevVid, prevKey, key);
  }

  togglePlayback() {
    if (!this.ready || !this.player) return false;
    try {
      if (this.playing) this.player.pauseVideo();
      else this.player.playVideo();
      return true;
    } catch {
      return false;
    }
  }

  next() {
    try { this.player?.nextVideo?.(); } catch { /* 忽略 */ }
  }

  previous() {
    try { this.player?.previousVideo?.(); } catch { /* 忽略 */ }
  }

  stop() {
    try { this.player?.pauseVideo?.(); } catch { /* 忽略 */ }
  }
}
