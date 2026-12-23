// Novedades del Panel Maestro: usuarios y compras que no estaban la última vez que se abrió en ESTE dispositivo.
// La primera lectura completa solo toma nota de lo que ya existe, sin avisar. Se conservan hasta tocar Entendido.
const KEY = 'kromi_admin_news_v1', MAX = 50;
const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(d?.seen) && Array.isArray(d?.news) ? d : null; } catch { return null; } };
const write = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin almacenamiento */ } };

export function updateNews(M, complete) {
  const old = read();
  if (!complete) return old?.news || [];   // a medias no se compara: lo que falte parecería nuevo después
  const now = [
    ...M.users.map((u) => ({ k: 'u|' + u.uid, type: 'user', uid: u.uid, username: u.username })),
    ...M.buys.map((b) => ({ k: `c|${b.uid}|${b.id || b.sku}`, type: 'buy', uid: b.uid, username: b.username, sku: b.sku, channel: b.channel, at: b.at })),
  ];
  const seen = new Set(old?.seen || []), fresh = old ? now.filter((n) => !seen.has(n.k)) : [];
  for (const n of now) seen.add(n.k);
  const news = [...fresh, ...(old?.news || [])].slice(0, MAX);
  write({ seen: [...seen], news });
  return news;
}
export function clearNews() { const d = read(); if (d) write({ ...d, news: [] }); }
