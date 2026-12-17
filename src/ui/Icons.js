// 內嵌 SVG 圖示：電視瀏覽器（LG webOS 等）可能冇彩色 Emoji 字型，用向量圖示最穩陣
const base = (inner, extra = '') =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${inner}</svg>`;

export const ICONS = {
  fullscreen: base('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  'fullscreen-exit': base('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  search: base('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  headphones: base('<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>'),
  settings: base('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  prev: base('<path d="M6 5v14"/><path d="M19 5l-9 7 9 7z" fill="currentColor"/>'),
  next: base('<path d="M18 5v14"/><path d="M5 5l9 7-9 7z" fill="currentColor"/>'),
  play: base('<path d="M8 5l12 7-12 7z" fill="currentColor"/>'),
  pause: base('<rect x="6" y="5" width="4.5" height="14" rx="1" fill="currentColor"/><rect x="13.5" y="5" width="4.5" height="14" rx="1" fill="currentColor"/>'),
  close: base('<path d="M6 6l12 12M18 6L6 18"/>'),
  plus: base('<path d="M12 5v14M5 12h14"/>'),
  note: base('<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.5"/><circle cx="17" cy="16" r="2.5"/>'),
  youtube: base('<rect x="3" y="6" width="18" height="12" rx="3.5"/><path d="M10.5 9.5l4.5 2.5-4.5 2.5z" fill="currentColor"/>'),
  folder: base('<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>'),
  chevron: base('<path d="M9 5l7 7-7 7"/>')
};

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    const name = el.getAttribute('data-icon');
    if (ICONS[name]) el.innerHTML = ICONS[name];
  });
}

export function setIcon(el, name) {
  if (el && ICONS[name]) el.innerHTML = ICONS[name];
}
