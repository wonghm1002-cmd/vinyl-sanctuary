import * as THREE from 'three';
import { loadCoverTexture, loadThumbTexture, loadWoodTexture } from './graphics/VinylCovers.js';
import { extractPaletteFromImage } from './graphics/ColorExtractor.js';
import { TurntableBuilder } from './graphics/TurntableBuilder.js';
import { RoomAmbience } from './graphics/RoomAmbience.js';
import { RecordWall } from './graphics/RecordWall.js';
import { DeskProps } from './graphics/DeskProps.js';
import { applyStudioEnvironment, setEnvironmentIntensity } from './graphics/EnvironmentMap.js';
import { VinylAudio } from './audio/VinylAudio.js';
import { loadLibrary, saveUserRecord, loadPrefs, savePref } from './data/Library.js';
import { YOUTUBE_PRESETS } from './data/YouTubePresets.js';
import { hydrateIcons, setIcon } from './ui/Icons.js';
import { Hud, IdleWatcher } from './ui/Hud.js';
import { Carousel } from './ui/Carousel.js';
import { PlayerPanel } from './ui/PlayerPanel.js';
import { SearchOverlay } from './ui/SearchOverlay.js';
import { MenuPopover } from './ui/MenuPopover.js';
import { isTVBrowser, toggleFullscreen, onFullscreenChange, keepScreenAwake } from './ui/FullscreenManager.js';

const AUTO_CYCLE_SECONDS = 180;

class VinylApp {
  constructor() {
    this.prefs = loadPrefs();
    const params = new URLSearchParams(location.search);
    const tvParam = params.get('tv');
    this.tvMode = tvParam === '1' ? true : tvParam === '0' ? false : (this.prefs.tv !== undefined ? Boolean(this.prefs.tv) : isTVBrowser());
    this.quality = this.prefs.quality || 'auto';
    this.theme = this.prefs.theme || 'walnut';
    this.rpm = Number(this.prefs.rpm) || 33.33;
    this.clockVisible = this.prefs.clock !== false;
    this.autoCycle = false;
    this.autoTimer = 0;
    this.isPlaying = true;
    this.has3D = false;
    this.fpsCap = 0;
    this.frameAccum = 0;
    this.selectToken = 0;
    this.ready = false;

    this.records = loadLibrary(YOUTUBE_PRESETS);
    this.currentIndex = Math.min(Math.max(0, Number(this.prefs.lastIndex) || 0), this.records.length - 1);

    this.hud = new Hud();
    this.audio = new VinylAudio();
    this.clock = new THREE.Clock();
    this.baseCamPos = new THREE.Vector3(-0.6, 5.7, 9.4);
    this.lookTarget = new THREE.Vector3(-0.6, 0.3, -0.9);
    this.mouseX = 0;
    this.mouseY = 0;
  }

  // ───────────────────────── 啟動 ─────────────────────────
  async boot() {
    hydrateIcons();
    this._applyTvClass();
    this.has3D = this._initRenderer();

    if (this.has3D) {
      const wood = await loadWoodTexture();
      await this._buildScene(wood);
    } else {
      document.getElementById('fallback-scene')?.classList.remove('hidden');
      document.getElementById('vinyl-canvas')?.classList.add('hidden');
    }

    this.carousel = new Carousel(this);
    this.panel = new PlayerPanel(this);
    this.search = new SearchOverlay(this);
    this.menu = new MenuPopover(this);
    this.carousel.render(this.records, this.currentIndex);

    this._bindEvents();
    this.idle = new IdleWatcher(() => this._isUiBusy());
    this.hud.setClockVisible(this.clockVisible);
    this.turntable?.setRpm(this.rpm);
    this.ambience?.setTheme(this.theme);
    this._applyThemeToScene();
    this.applyQuality();
    this.setPlaying(true);

    await this.selectRecord(this.currentIndex, { initial: true });

    this.ready = true;
    document.getElementById('boot-screen')?.classList.add('done');
    keepScreenAwake();
    this.clock.start();
    this._animate();
    this._showFirstRunHints();
  }

  _initRenderer() {
    try {
      this.canvas = document.getElementById('vinyl-canvas');
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      if (!this.renderer.capabilities.isWebGL2) throw new Error('need WebGL2');
    } catch {
      return false;
    }
    const r = this.renderer;
    r.setSize(window.innerWidth, window.innerHeight);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x100d0b);
    this.scene.fog = new THREE.FogExp2(0x100d0b, 0.03);
    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
    this._updateCameraBase();
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.lookTarget);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      r.setSize(window.innerWidth, window.innerHeight);
      this._updateCameraBase();
    });
    return true;
  }

  _updateCameraBase() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.85) this.baseCamPos.set(-0.6, 9.4, 15.2);
    else if (aspect < 1.25) this.baseCamPos.set(-0.5, 7.4, 12.0);
    else this.baseCamPos.set(-0.6, 5.7, 9.4);
  }

  async _buildScene(wood) {
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.aniso = aniso;
    const thumbs = await Promise.all(this.records.slice(0, 12).map((rec) => loadThumbTexture(rec)));
    const first = await loadCoverTexture(this.records[this.currentIndex], aniso);

    applyStudioEnvironment(this.renderer, this.scene, 0.6);
    this.ambience = new RoomAmbience(this.scene, wood);
    this.turntable = new TurntableBuilder(this.scene, wood, first.texture);
    this.wall = new RecordWall(this.scene, wood, this.records.slice(0, 12), thumbs);
    this.props = new DeskProps(this.scene);

    // 唱盤底光環對準唱盤真實位置
    const platterPos = new THREE.Vector3();
    this.turntable.platterGroup.getWorldPosition(platterPos);
    this.ambience.haloMesh.position.set(platterPos.x, 0.905, platterPos.z);
  }

  _applyTvClass() {
    document.documentElement.classList.toggle('tv-mode', this.tvMode);
  }

  _applyThemeToScene() {
    const neon = this.theme === 'neon';
    this.turntable?.setRoomTheme(this.theme);
    this.wall?.setTheme(this.theme);
    this.props?.setTheme(this.theme);
    if (this.scene) setEnvironmentIntensity(this.scene, neon ? 0.28 : 0.6);
  }

  applyQuality() {
    const effective = this.quality === 'auto' ? (this.tvMode ? 'lite' : 'high') : this.quality;
    const lite = effective === 'lite';
    document.documentElement.classList.toggle('lite', lite);
    this.fpsCap = lite ? 30 : 0;
    if (!this.has3D) return;
    this.renderer.setPixelRatio(lite ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.ambience?.setShadows(!lite);
  }

  _showFirstRunHints() {
    setTimeout(() => this.hud.toast('按 F 或右上角圖示進入全螢幕　空白鍵：播放／暫停　← →：換碟', 5200), 1200);
    if (!this.prefs.seenPanel && window.innerWidth > 820) {
      this.savePref('seenPanel', true);
      setTimeout(() => this.panel.open(), 2400);
    }
  }

  // ───────────────────────── 換碟 ─────────────────────────
  async selectRecord(index, opts = {}) {
    const count = this.records.length;
    index = ((index % count) + count) % count;
    const token = ++this.selectToken;
    this.currentIndex = index;
    const rec = this.records[index];

    this.carousel?.setActive(index);
    this.wall?.setCurrent(index < 12 ? index : -1);
    this.hud.setPlaque(rec);
    this.savePref('lastIndex', index);
    this.panel?.setRecord(rec, Boolean(opts.userInitiated));
    this._updateFallback(rec);

    const { texture, image } = await loadCoverTexture(rec, this.aniso || 4, this.records[this.currentIndex]?.id);
    if (token !== this.selectToken) return;

    const palette = extractPaletteFromImage(image);
    this.hud.setAccent(palette.primary);
    if (this.turntable) {
      this.turntable.setAlbumTexture(texture, palette);
      this.turntable.setVinylFinish(rec.finish);
      if (opts.initial) this.turntable.swapAnimTimer = 0;
    }
    this.ambience?.setPalette(palette);
    if (opts.userInitiated) this.audio.playNeedleDrop();
    this.menu?.sync();
  }

  nextRecord() {
    this.selectRecord(this.currentIndex + 1, { userInitiated: true });
  }

  prevRecord() {
    this.selectRecord(this.currentIndex - 1, { userInitiated: true });
  }

  addRecord(rec) {
    let idx = this.records.findIndex((r) => r.id === rec.id);
    if (idx < 0) {
      rec.youtube = null;
      this.records.push(rec);
      saveUserRecord(rec);
      idx = this.records.length - 1;
      this.carousel.render(this.records, idx);
    }
    this.selectRecord(idx, { userInitiated: true });
    this.toast('已加入唱片櫃：' + rec.album);
  }

  _updateFallback(rec) {
    if (this.has3D) return;
    const bg = document.getElementById('fb-bg');
    const label = document.getElementById('fb-label');
    const url = `url("${rec.cover}")`;
    if (bg) bg.style.backgroundImage = url;
    if (label) label.style.backgroundImage = url;
  }

  // ───────────────────────── 播放狀態 ─────────────────────────
  setPlaying(playing) {
    this.isPlaying = playing;
    this.turntable?.setPlaying(playing);
    this.audio.setPlaying(playing);
    document.getElementById('fb-vinyl')?.classList.toggle('paused', !playing);
    setIcon(document.getElementById('btn-play'), playing ? 'pause' : 'play');
    this.hud.setStatus(playing, this.rpm);
  }

  togglePlay() {
    if (this.panel?.controlYouTube('toggle')) return;
    this.setPlaying(!this.isPlaying);
  }

  onExternalPlayState(playing) {
    this.setPlaying(playing);
  }

  setTrackLabel(text) {
    this.hud.setTrack(text);
  }

  playLocalFile(file) {
    this.panel.showSource('local', true);
    this.panel.stopExternal();
    this.audio.loadAudioFile(file, (playing, title) => {
      this.setPlaying(playing);
      this.hud.setTrack(title);
    });
  }

  toast(text, ms) {
    this.hud.toast(text, ms);
  }

  savePref(key, value) {
    this.prefs[key] = value;
    savePref(key, value);
  }

  // ───────────────────────── 設定 ─────────────────────────
  getSetting(key) {
    switch (key) {
      case 'finish': return this.records[this.currentIndex]?.finish ?? 0;
      case 'theme': return this.theme;
      case 'rpm': return this.rpm >= 40 ? '45' : '33.33';
      case 'quality': return this.quality;
      case 'crackle': return this.audio.crackleEnabled;
      case 'rain': return this.audio.rainEnabled;
      case 'clock': return this.clockVisible;
      case 'autocycle': return this.autoCycle;
      case 'tv': return this.tvMode;
      default: return null;
    }
  }

  applySetting(key, value) {
    switch (key) {
      case 'finish':
        this.records[this.currentIndex].finish = Number(value);
        this.turntable?.setVinylFinish(Number(value));
        break;
      case 'theme':
        this.theme = value;
        this.savePref('theme', value);
        this.ambience?.setTheme(value);
        this._applyThemeToScene();
        break;
      case 'rpm':
        this.rpm = Number(value);
        this.savePref('rpm', this.rpm);
        this.turntable?.setRpm(this.rpm);
        this.hud.setStatus(this.isPlaying, this.rpm);
        break;
      case 'quality':
        this.quality = value;
        this.savePref('quality', value);
        this.applyQuality();
        break;
      case 'crackle':
        if (this.audio.crackleEnabled !== Boolean(value)) this.audio.toggleCrackle();
        break;
      case 'rain':
        if (this.audio.rainEnabled !== Boolean(value)) this.audio.toggleRain();
        break;
      case 'clock':
        this.clockVisible = Boolean(value);
        this.savePref('clock', this.clockVisible);
        this.hud.setClockVisible(this.clockVisible);
        break;
      case 'autocycle':
        this.autoCycle = Boolean(value);
        this.autoTimer = 0;
        break;
      case 'tv':
        this.tvMode = Boolean(value);
        this.savePref('tv', this.tvMode);
        this._applyTvClass();
        this.applyQuality();
        break;
      default:
        break;
    }
  }

  // ───────────────────────── 輸入／介面事件 ─────────────────────────
  _isUiBusy() {
    const tag = document.activeElement?.tagName;
    return this.panel?.isOpen() || this.menu?.isOpen() || this.search?.isOpen() || tag === 'INPUT';
  }

  async doFullscreen() {
    const result = await toggleFullscreen();
    if (result === null) {
      this.toast(this.tvMode
        ? '呢部電視瀏覽器唔俾網頁自己轉全螢幕，請用瀏覽器本身選單揀「全螢幕」'
        : '瀏覽器拒絕全螢幕，請直接按 F11');
    }
  }

  _closeOverlays() {
    if (this.search.isOpen()) { this.search.close(); return true; }
    if (this.menu.isOpen()) { this.menu.close(); return true; }
    if (this.panel.isOpen()) { this.panel.close(); return true; }
    return false;
  }

  _bindEvents() {
    const byId = (id) => document.getElementById(id);
    byId('btn-fullscreen')?.addEventListener('click', () => this.doFullscreen());
    byId('btn-search')?.addEventListener('click', () => this.search.open());
    byId('btn-panel')?.addEventListener('click', () => this.panel.toggle());
    byId('btn-menu')?.addEventListener('click', () => this.menu.toggle());
    byId('btn-play')?.addEventListener('click', () => this.togglePlay());
    byId('btn-prev')?.addEventListener('click', () => this.prevRecord());
    byId('btn-next')?.addEventListener('click', () => this.nextRecord());

    onFullscreenChange((on) => setIcon(byId('btn-fullscreen'), on ? 'fullscreen-exit' : 'fullscreen'));

    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      // 27 = Esc、461 = LG 遙控 Back、10009 = Tizen Back
      if (e.key === 'Escape' || e.keyCode === 461 || e.keyCode === 10009) {
        if (this._closeOverlays()) e.preventDefault();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      const actions = {
        Space: () => this.togglePlay(),
        ArrowLeft: () => this.prevRecord(),
        ArrowRight: () => this.nextRecord(),
        KeyF: () => this.doFullscreen(),
        KeyS: () => this.search.open(),
        KeyP: () => this.panel.toggle(),
        KeyM: () => this.menu.toggle(),
        KeyT: () => { this.applySetting('theme', this.theme === 'walnut' ? 'neon' : 'walnut'); this.menu.sync(); },
        KeyC: () => { this.applySetting('clock', !this.clockVisible); this.menu.sync(); }
      };
      const fn = actions[e.code];
      if (fn) {
        e.preventDefault();
        fn();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) e.preventDefault();
    });

    // 3D 唱片牆：滑鼠懸停高亮、點擊換碟；雙擊切換全螢幕
    const canvas = byId('vinyl-canvas');
    canvas?.addEventListener('pointermove', (e) => {
      this.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      this.mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      this.wall?.updatePointer(e.clientX, e.clientY);
    });
    canvas?.addEventListener('pointerleave', () => this.wall?.clearPointer());
    canvas?.addEventListener('click', (e) => {
      if (!this.wall) return;
      this.wall.updatePointer(e.clientX, e.clientY);
      const idx = this.wall.pick(this.camera);
      if (idx >= 0 && idx !== this.currentIndex) this.selectRecord(idx, { userInitiated: true });
    });
    canvas?.addEventListener('dblclick', () => this.doFullscreen());

    // 拖放本機歌曲
    const overlay = byId('drop-overlay');
    window.addEventListener('dragover', (e) => { e.preventDefault(); overlay?.classList.add('visible'); });
    window.addEventListener('dragleave', (e) => { if (e.relatedTarget === null) overlay?.classList.remove('visible'); });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      overlay?.classList.remove('visible');
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith('audio/')) this.playLocalFile(file);
    });
  }

  // ───────────────────────── 主迴圈 ─────────────────────────
  _animate() {
    requestAnimationFrame(() => this._animate());
    if (!this.has3D) return;

    let dt = this.clock.getDelta();
    if (this.fpsCap) {
      this.frameAccum += dt;
      if (this.frameAccum < 1 / this.fpsCap - 0.002) return;
      dt = this.frameAccum;
      this.frameAccum = 0;
    }
    dt = Math.min(dt, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.autoCycle) {
      this.autoTimer += dt;
      if (this.autoTimer >= AUTO_CYCLE_SECONDS) {
        this.autoTimer = 0;
        this.nextRecord();
      }
    }

    // 鏡頭：輕微視差漂移，令畫面有呼吸感
    const cam = this.camera;
    const tx = this.baseCamPos.x + this.mouseX * 0.4 + Math.sin(elapsed * 0.25) * 0.14;
    const ty = this.baseCamPos.y - this.mouseY * 0.24 + Math.cos(elapsed * 0.2) * 0.08;
    cam.position.x += (tx - cam.position.x) * Math.min(1, dt * 2);
    cam.position.y += (ty - cam.position.y) * Math.min(1, dt * 2);
    cam.position.z += (this.baseCamPos.z - cam.position.z) * Math.min(1, dt * 2);
    cam.lookAt(this.lookTarget);

    // 本機歌曲讀真實音量；Apple Music／YouTube 係加密串流，改用柔和呼吸光
    const real = this.audio.getAudioEnergy();
    const breathing = this.isPlaying ? 0.1 + 0.08 * Math.sin(elapsed * 1.6) : 0;
    const energy = real > 0.01 ? real : breathing;

    this.turntable.update(dt, elapsed, cam.position, energy);
    this.ambience.update(dt, elapsed, energy);
    this.wall.update(dt, cam, this.ambience.currentPrimary, !document.body.classList.contains('idle') && !this._isUiBusy());
    this.props.update(dt, elapsed);
    this.renderer.render(this.scene, cam);
  }
}

const app = new VinylApp();
window.__VINYL_APP__ = app;

const helpTimer = setTimeout(() => {
  if (!app.ready) document.getElementById('boot-help')?.classList.remove('hidden');
}, 12000);

app.boot().then(() => clearTimeout(helpTimer)).catch((err) => {
  console.error('Boot error:', err);
  document.getElementById('boot-help')?.classList.remove('hidden');
});
