/* FORGE — icônes (traits, 24 × 24) */
'use strict';
const IC = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7 14h3M12 14h5M7 17h6"/>',
  library: '<path d="M4 4h5v16H4zM10 4h5v16h-5z"/><path d="M16 5l4 1-3 14-4-1"/>',
  routines: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1.3"/><circle cx="4" cy="12" r="1.3"/><circle cx="4" cy="18" r="1.3"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  barbell: '<path d="M2 12h20"/><rect x="4" y="7" width="3" height="10" rx="1"/><rect x="17" y="7" width="3" height="10" rx="1"/><path d="M7 9v6M17 9v6"/>',
  dumbbell: '<path d="M7 12h10"/><rect x="2.5" y="8" width="4.5" height="8" rx="1.5"/><rect x="17" y="8" width="4.5" height="8" rx="1.5"/>',
  arm: '<path d="M5 20c0-6 1-10 4-13 1.5-1.5 3.5-2 5-1l1 2-3 1c-1 2-1 4 0 6 2-2 5-2 7 0 1.5 1.5 1 4-1 5H5z"/>',
  flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1.5 1 2.5 2.5 3 4 .8-2 .5-4 0-7z"/>',
  repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  none: '<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5l-2.5 4M8 10L3.5 8.5"/>',
  shoe: '<path d="M3 17h17a1 1 0 0 0 1-1c0-2-2-3-5-3.5L12 9l-2 1-2-3-5 2z"/><path d="M3 17v2h18"/>',
  bike: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-7h6l3 7M9.5 9.5L12 16.5h-6.5M14 6h3"/>',
  glove: '<path d="M7 10V7a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v6a5 5 0 0 1-5 5H9a3 3 0 0 1-3-3v-2a3 3 0 0 1 3-3h4"/><path d="M8 18v3h8v-3"/>',
  oval: '<ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-35 12 12)"/><path d="M9 15l6-6M10 11l3 3M12 9l3 3"/>',
  racket: '<ellipse cx="14" cy="9" rx="6" ry="6.5"/><path d="M10 14l-6 6M11 6l6 6M9 10l6-6"/>',
  waves: '<path d="M2 9c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/><path d="M2 15c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/>',
  mountain: '<path d="M2 20l7-12 4 6 3-4 6 10z"/><path d="M7.5 11l1.5 1.5 1.5-1.5"/>',
  basket: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.5 5.5c3 3 3 10 0 13M18.5 5.5c-3 3-3 10 0 13"/>',
  dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  gym: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-7h10v7M7 17h10"/>',
  kettlebell: '<path d="M8 9a4 4 0 1 1 8 0"/><path d="M6.5 11h11l1.5 3a6 6 0 0 1-5 7h-4a6 6 0 0 1-5-7z"/>',
  band: '<path d="M4 7c4-4 12-4 16 0M4 17c4 4 12 4 16 0"/><path d="M4 7c-1 3-1 7 0 10M20 7c1 3 1 7 0 10"/>',
  pullbar: '<path d="M3 5h18M5 5v16M19 5v16"/><path d="M9 5v3M15 5v3"/>',
  bench: '<path d="M3 11h18"/><rect x="3" y="9" width="18" height="3" rx="1"/><path d="M6 12v7M18 12v7M10 12v4h4v-4"/>',
  body: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v7M7 10l5-1 5 1M9 22l3-8 3 8"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  swap: '<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 12l4 4-4 4"/><path d="M21 16H7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M9 17h6v4H9z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  skip: '<path d="M5 4l10 8-10 8z"/><path d="M19 4v16"/>',
  cloud: '<path d="M7 18a5 5 0 0 1-.5-10 6 6 0 0 1 11.5 2A4 4 0 0 1 17 18z"/>',
  device: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M11 18h2"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a4.5 4.5 0 0 1 9-3 4.5 4.5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'
};
function ic(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[name] || IC.dots}</svg>`;
}

/* Petite silhouette (vue de face) avec le muscle mis en avant */
function muscleIco(m, cls = '') {
  const on = 'var(--hl)', off = 'var(--fig)';
  const f = k => (k === m || (m === 'cardio' && k !== 'x')) ? on : off;
  const back = ['dos', 'ischios', 'fessiers', 'triceps', 'mollets'].includes(m);
  return `<svg class="mico ${cls}" viewBox="0 0 32 40" aria-hidden="true">
    <circle cx="16" cy="5" r="3.6" fill="${off}"/>
    <path d="M10 10.5h12l-1 9H11z" fill="${back && m === 'dos' ? on : f('pecs')}"/>
    ${back ? '' : `<path d="M11 19.5h10l-.6 5h-8.8z" fill="${f('abdos')}"/>`}
    ${back ? `<path d="M11 19.5h10l-.6 5h-8.8z" fill="${m === 'dos' ? on : off}"/>` : ''}
    <circle cx="9.3" cy="11.6" r="2.4" fill="${f('epaules')}"/><circle cx="22.7" cy="11.6" r="2.4" fill="${f('epaules')}"/>
    <path d="M6.8 13.5l-1.4 7h2.6l1.3-7z" fill="${m === 'biceps' || m === 'triceps' ? on : off}"/><path d="M25.2 13.5l1.4 7h-2.6l-1.3-7z" fill="${m === 'biceps' || m === 'triceps' ? on : off}"/>
    <path d="M5.4 21l-.6 6h2.2l.8-6z" fill="${off}"/><path d="M26.6 21l.6 6h-2.2l-.8-6z" fill="${off}"/>
    <path d="M11.2 24.8h9.6l.2 2.4H11z" fill="${f('fessiers')}"/>
    <path d="M11 27.4h4.6l-.4 6.4H11.6z" fill="${m === 'quadriceps' || m === 'ischios' ? on : off}"/><path d="M21 27.4h-4.6l.4 6.4h3.6z" fill="${m === 'quadriceps' || m === 'ischios' ? on : off}"/>
    <path d="M11.7 34.4h3.4l-.4 5h-2.6z" fill="${f('mollets')}"/><path d="M20.3 34.4h-3.4l.4 5h2.6z" fill="${f('mollets')}"/>
    ${back ? '<text x="16" y="39.5" font-size="0" fill="none">dos</text>' : ''}
  </svg>`;
}
