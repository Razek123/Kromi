// Íconos de trazo del Panel Maestro (24×24, heredan currentColor)
const P = {
  chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.4c2.1.8 3.5 2.8 3.5 5.6',
  bag: 'M5 8h14l1 12.5H4zM8.5 8V7a3.5 3.5 0 0 1 7 0v1', chat: 'M4 4.5h16v12H11l-5 4v-4H4z', gift: 'M4 11h16v9.5H4zM3 7h18v4H3zM12 7v13.5M12 7C9 7 7 5.8 7 4.4 7 3 9 2.6 10.2 3.8 11.2 4.8 12 7 12 7zM12 7c3 0 5-1.2 5-2.6 0-1.4-2-1.8-3.2-.6C12.8 4.8 12 7 12 7z',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20.5 20.5L15.2 15.2', reload: 'M20 5v5h-5M4 19v-5h5M19 10a7.5 7.5 0 0 0-13.3-2.5M5 14a7.5 7.5 0 0 0 13.3 2.5', out: 'M10 4H5v16h5M14.5 8l4 4-4 4M18.5 12H9.5',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4',
  down: 'M6 9.5l6 6 6-6', check: 'M5 12.5l4.5 4.5L19 7.5', close: 'M6 6l12 12M18 6L6 18', warn: 'M12 4l9 16H3zM12 10v4.5M12 17.3v.2',
};
export const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const STAR = 'M12 3l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L2.9 9.7l6.3-.9z';
export const stars = (n) => `<span class="stars" role="img" aria-label="${n} de 5 estrellas">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="${STAR}"/></svg>`).join('')}</span>`;
