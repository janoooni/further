// One line-icon set for the whole game (24 x 24, 1.8 px strokes, currentColor).
const P = {
  energy: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M12 9.5c1.3 1.6 2 2.6 2 3.5a2 2 0 0 1-4 0c0-.9.7-1.9 2-3.5z" fill="currentColor" stroke="none"/>',
  drop: '<path d="M12 3c3.6 4.4 5.5 7.4 5.5 10a5.5 5.5 0 0 1-11 0c0-2.6 1.9-5.6 5.5-10z"/>',
  echo: '<circle cx="6" cy="12" r="1.6" fill="currentColor"/><path d="M10 8.5a5 5 0 0 1 0 7"/><path d="M13.5 6a8.5 8.5 0 0 1 0 12"/><path d="M17 3.5a12 12 0 0 1 0 17"/>',
  pollen: '<circle cx="12" cy="12" r="5"/><g fill="currentColor" stroke="none"><circle cx="12" cy="4" r="1.2"/><circle cx="12" cy="20" r="1.2"/><circle cx="4" cy="12" r="1.2"/><circle cx="20" cy="12" r="1.2"/><circle cx="6.3" cy="6.3" r="1.1"/><circle cx="17.7" cy="17.7" r="1.1"/><circle cx="17.7" cy="6.3" r="1.1"/><circle cx="6.3" cy="17.7" r="1.1"/><circle cx="10.5" cy="11" r=".9"/><circle cx="13.4" cy="13" r=".9"/></g>',
  agave: '<path d="M12 21V6"/><path d="M12 9l-4-2M12 9l4-2M12 13l-5-1.5M12 13l5-1.5"/><circle cx="7" cy="6.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="17" cy="6.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="6" cy="11.3" r="1.6" fill="currentColor" stroke="none"/><circle cx="18" cy="11.3" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="4" r="1.6" fill="currentColor" stroke="none"/><path d="M12 21l-5-3M12 21l5-3M12 21l-2.5-4.5M12 21l2.5-4.5"/>',
  seed: '<path d="M12 3c4 3.5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-6.5 6-10z"/><path d="M12 8v9"/>',
  pup: '<path d="M2 11c2-1 4-1 5 .5L9 9l1.4 2h3.2L15 9l2 2.5c1-1.5 3-1.5 5-.5-2 .8-3 2.5-3.5 4.5-1.5-1-3.5-1-4.5.5L12 14.5 10 16c-1-1.5-3-1.5-4.5-.5C5 13.5 4 11.8 2 11z"/><circle cx="12" cy="18.5" r="2.2"/>',
  bat: '<path d="M1.5 10c2.5-1.3 5-1.2 6.4.6L10 7.8l1.4 2.4h1.2L14 7.8l2.1 2.8c1.4-1.8 3.9-1.9 6.4-.6-2.6 1-3.9 3.2-4.4 5.7-1.9-1.3-4.4-1.2-5.6.6L12 17.5l-.5-1.2c-1.2-1.8-3.7-1.9-5.6-.6-.5-2.5-1.8-4.7-4.4-5.7z"/>',
  moon: '<path d="M19 15.5A8 8 0 0 1 8.5 5 8 8 0 1 0 19 15.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  map: '<path d="M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5L3 20.5z"/><path d="M9 3.5v14.5M15 6v14.5"/>',
  feedback: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  end: '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4M18 12H9"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.7"/><circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none"/>',
  scan: '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><circle cx="12" cy="12" r="4"/><path d="M12 10v4M10 12h4"/>',
  cave: '<path d="M2 20c1-6 4-12 10-12s9 6 10 12z"/><path d="M8 20c0-3 1.5-6 4-6s4 3 4 6"/><path d="M9 8l-1 2.5M14.5 8.3l1 2.2"/>',
  canyon: '<path d="M2 20l2-11 3 2 1-6 3 15M22 20l-2-12-3 3-1-5-3 14"/><path d="M8 20c1.5-1 6.5-1 8 0"/>',
  mine: '<path d="M4 20V9l8-5 8 5v11"/><path d="M8 20v-8h8v8"/><path d="M8 12l8 0M10 12v8M14 12v8"/>',
  pine: '<path d="M12 2l-5 7h3l-4 6h4l-3 4h10l-3-4h4l-4-6h3z"/><path d="M12 19v3"/>',
  cactus: '<path d="M10 21V5a2 2 0 0 1 4 0v16"/><path d="M10 13H7a2 2 0 0 1-2-2V8M14 11h3a2 2 0 0 0 2-2V6"/><path d="M6 21h12"/>',
  grass: '<path d="M3 21c1-4 2-7 4-9M7 21c0-5 1-9 3-12M12 21c0-6 0-11 0-15M16 21c0-5-1-8-3-11M20 21c-1-4-2-7-4-9"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3.5 2.5-5.5 6.5-5.5 0 3.5-2.5 5.5-6.5 5.5z"/><path d="M7 21h10"/>',
  lamp: '<path d="M12 3v3M7 9h10l-2 5H9z"/><path d="M12 14v7M9 21h6"/><path d="M5 17l-1.5 1.5M19 17l1.5 1.5"/>',
  feeder: '<path d="M12 2v3"/><path d="M8 5h8v8a4 4 0 0 1-8 0z"/><path d="M5 17h14l-2 3H7z"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>',
  exit: '<path d="M4 21V10a8 8 0 0 1 16 0v11"/><path d="M9 15h7M13 12l3 3-3 3"/>',
  roost: '<path d="M3 4h18"/><path d="M9 4v3M15 4v3"/><path d="M7 7c0 4 1 8 2 9s1.5-5 2-9M13 7c0 4 1 8 2 9s1.5-5 2-9"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v6"/>',
  keys: '<rect x="2" y="13" width="6" height="6" rx="1.2"/><rect x="9" y="13" width="6" height="6" rx="1.2"/><rect x="16" y="13" width="6" height="6" rx="1.2"/><rect x="9" y="5" width="6" height="6" rx="1.2"/>',
  space: '<rect x="2" y="9" width="20" height="7" rx="1.5"/><path d="M7 12.5h10"/>',
  trail: '<path d="M4 20c4-1 4-6 8-7s4-6 8-8"/><path d="M5 9l.5 1.5L7 11l-1.5.5L5 13l-.5-1.5L3 11l1.5-.5zM17 15l.4 1.1 1.1.4-1.1.4-.4 1.1-.4-1.1-1.1-.4 1.1-.4z" fill="currentColor"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  battery: '<rect x="3" y="8" width="16" height="8" rx="1.5"/><path d="M21 11v2"/><path d="M6 11h3"/>',
  route: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6" stroke-dasharray="2 2.5"/>',
  heal: '<path d="M12 3c2 3 6 4 6 9a6 6 0 0 1-12 0c0-5 4-6 6-9z"/><path d="M12 10v6M9 13h6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  touch: '<path d="M9 11V5a1.5 1.5 0 0 1 3 0v5.5M12 10V8.5a1.5 1.5 0 0 1 3 0V11M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.6 14.6a1.5 1.5 0 0 1 2.3-1.9L9 15V11"/>',
};

export function icon(name, size = 24, extra = '') {
  return `<svg class="ic ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

// Same icons for canvas drawing (minimap, map).
const cache = new Map();
export function iconImage(name, color, size = 48) {
  const key = name + color + size;
  if (cache.has(key)) return cache.get(key);
  const svg = icon(name, size).replace('stroke="currentColor"', `stroke="${color}"`).replace(/currentColor/g, color)
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  cache.set(key, img);
  return img;
}
