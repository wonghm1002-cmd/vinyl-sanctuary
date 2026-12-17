// 全螢幕、防熄機、電視瀏覽器偵測（LG webOS / Samsung Tizen 等）
export function isTVBrowser() {
  return /Web0S|webOS|SMART-TV|SmartTV|Tizen|NetCast|HbbTV|BRAVIA|Roku|AFTM|CrKey/i.test(navigator.userAgent || '');
}

function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
}

export function canFullscreen() {
  const el = document.documentElement;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.msRequestFullscreen);
}

export function isFullscreen() {
  return Boolean(fsElement()) || (window.innerHeight >= screen.height - 2 && window.innerWidth >= screen.width - 2 && screen.height > 700);
}

export async function toggleFullscreen() {
  const el = document.documentElement;
  try {
    if (fsElement()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      await exit?.call(document);
      return false;
    }
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.msRequestFullscreen;
    if (!req) return null;
    await req.call(el, { navigationUI: 'hide' });
    return true;
  } catch {
    // 電視瀏覽器可能拒絕網頁自行轉全螢幕
    return null;
  }
}

export function onFullscreenChange(callback) {
  ['fullscreenchange', 'webkitfullscreenchange', 'MSFullscreenChange'].forEach((evt) => {
    document.addEventListener(evt, () => callback(Boolean(fsElement())));
  });
}

let wakeLock = null;

export async function requestWakeLock() {
  try {
    if (!('wakeLock' in navigator)) return false;
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener?.('release', () => { wakeLock = null; });
    return true;
  } catch {
    return false;
  }
}

export function keepScreenAwake() {
  requestWakeLock();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !wakeLock) requestWakeLock();
  });
}
