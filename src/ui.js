// Petits outils d'affichage partagés par les écrans.
import * as S from './store.js';
import { icon, heartIcon } from './icons.js';
import { settings } from './settings.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let toastTimer;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/** Fenêtre du bas. Renvoie l'élément ; fermer avec closeModal(). */
export function modal(html) {
  const m = $('#modal');
  const x = html.includes('cs-head') || html.includes('class="onb"') ? '' : `<button type="button" class="sheet-x" data-close aria-label="Fermer">${icon('close', { size: 22 })}</button>`;
  m.innerHTML = `<div class="sheet ${x ? 'has-x' : ''}">${x}${html}</div>`;
  m.hidden = false;
  m.onclick = (e) => {
    if (e.target === m || e.target.closest('[data-close]')) closeModal();
  };
  return m;
}
export function closeModal() {
  const m = $('#modal');
  m.hidden = true;
  m.innerHTML = '';
}

export const fmtTime = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}`);
export const euro = (n) => n.toFixed(2).replace('.', ',') + ' €';
/** Monnaies proposées aux vendeurs (le prix est affiché tel quel : aucun paiement ne passe par Doumouni) */
export const CURRENCIES = {
  EUR: { label: 'Euro (€)', sym: '€', dec: 2 },
  CAD: { label: 'Dollar canadien ($ CA)', sym: '$ CA', dec: 2 },
  USD: { label: 'Dollar américain ($ US)', sym: '$ US', dec: 2 },
  XOF: { label: 'Franc CFA, Afrique de l’Ouest (FCFA)', sym: 'FCFA', dec: 0 },
  XAF: { label: 'Franc CFA, Afrique centrale (FCFA)', sym: 'FCFA', dec: 0 },
  GBP: { label: 'Livre sterling (£)', sym: '£', dec: 2 },
  CNY: { label: 'Yuan (¥)', sym: '¥', dec: 2 },
  MAD: { label: 'Dirham marocain (DH)', sym: 'DH', dec: 2 },
  NGN: { label: 'Naira (₦)', sym: '₦', dec: 0 },
  GHS: { label: 'Cedi (GH₵)', sym: 'GH₵', dec: 2 },
  GNF: { label: 'Franc guinéen (GNF)', sym: 'GNF', dec: 0 },
  CDF: { label: 'Franc congolais (FC)', sym: 'FC', dec: 0 },
  TND: { label: 'Dinar tunisien (DT)', sym: 'DT', dec: 3 },
  DZD: { label: 'Dinar algérien (DA)', sym: 'DA', dec: 2 },
  EGP: { label: 'Livre égyptienne (E£)', sym: 'E£', dec: 2 },
  KES: { label: 'Shilling kényan (KSh)', sym: 'KSh', dec: 2 },
  ZAR: { label: 'Rand sud-africain (R)', sym: 'R', dec: 2 },
  HTG: { label: 'Gourde haïtienne (G)', sym: 'G', dec: 2 },
  CHF: { label: 'Franc suisse (CHF)', sym: 'CHF', dec: 2 },
  MXN: { label: 'Peso mexicain ($ MX)', sym: '$ MX', dec: 2 },
  BRL: { label: 'Real brésilien (R$)', sym: 'R$', dec: 2 },
  JPY: { label: 'Yen (¥)', sym: '¥ JP', dec: 0 },
  INR: { label: 'Roupie indienne (₹)', sym: '₹', dec: 2 },
  AUD: { label: 'Dollar australien ($ AU)', sym: '$ AU', dec: 2 },
};
// ---- Monnaie selon le pays du téléphone (fuseau horaire d'abord, puis langue) ----
const TZ_CUR = [
  [/^America\/(Moncton|Halifax|Glace_Bay|Goose_Bay|St_Johns|Toronto|Montreal|Nipigon|Thunder_Bay|Iqaluit|Winnipeg|Regina|Swift_Current|Edmonton|Calgary|Vancouver|Whitehorse|Dawson|Yellowknife|Inuvik|Rankin_Inlet|Resolute|Cambridge_Bay)$/, 'CAD'],
  [/^America\/Mexico_City|^America\/(Monterrey|Cancun|Tijuana|Merida)$/, 'MXN'], [/^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem)$/, 'BRL'], [/^America\/Port-au-Prince$/, 'HTG'],
  [/^America\//, 'USD'], [/^Pacific\/Honolulu$/, 'USD'],
  [/^Europe\/London$/, 'GBP'], [/^Europe\/Zurich$/, 'CHF'], [/^Europe\//, 'EUR'],
  [/^Africa\/(Bamako|Dakar|Abidjan|Ouagadougou|Lome|Niamey|Porto-Novo|Bissau)$/, 'XOF'],
  [/^Africa\/(Douala|Libreville|Brazzaville|Ndjamena|Bangui|Malabo)$/, 'XAF'],
  [/^Africa\/Casablanca$/, 'MAD'], [/^Africa\/Lagos$/, 'NGN'], [/^Africa\/Accra$/, 'GHS'], [/^Africa\/Conakry$/, 'GNF'], [/^Africa\/(Kinshasa|Lubumbashi)$/, 'CDF'],
  [/^Africa\/Tunis$/, 'TND'], [/^Africa\/Algiers$/, 'DZD'], [/^Africa\/Cairo$/, 'EGP'], [/^Africa\/Nairobi$/, 'KES'], [/^Africa\/Johannesburg$/, 'ZAR'],
  [/^Asia\/(Shanghai|Chongqing|Urumqi)$/, 'CNY'], [/^Asia\/Tokyo$/, 'JPY'], [/^Asia\/(Kolkata|Calcutta)$/, 'INR'], [/^Australia\//, 'AUD'],
];
const REGION_CUR = { CA: 'CAD', US: 'USD', GB: 'GBP', CH: 'CHF', CN: 'CNY', JP: 'JPY', IN: 'INR', AU: 'AUD', MX: 'MXN', BR: 'BRL', HT: 'HTG', MA: 'MAD', NG: 'NGN', GH: 'GHS', GN: 'GNF', CD: 'CDF', TN: 'TND', DZ: 'DZD', EG: 'EGP', KE: 'KES', ZA: 'ZAR',
  ML: 'XOF', SN: 'XOF', CI: 'XOF', BF: 'XOF', BJ: 'XOF', TG: 'XOF', NE: 'XOF', GW: 'XOF', CM: 'XAF', GA: 'XAF', CG: 'XAF', TD: 'XAF', CF: 'XAF', GQ: 'XAF' };
/** Monnaie la plus probable pour la personne (pour pré-remplir le choix ; elle peut toujours la changer) */
export function detectCurrency() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const hit = TZ_CUR.find(([re]) => re.test(tz));
    if (hit) return hit[1];
  } catch { /* */ }
  for (const l of navigator.languages || [navigator.language || '']) {
    const r = (l.split('-')[1] || '').toUpperCase();
    if (REGION_CUR[r]) return REGION_CUR[r];
  }
  return 'EUR';
}
/** Prix dans la monnaie du vendeur : « 12,50 € », « 6 500 FCFA », « 14,00 $ CA » */
export function money(n, cur = 'EUR') {
  const c = CURRENCIES[cur] || CURRENCIES.EUR;
  if (cur === 'EUR') return euro(n);
  const num = Number(n).toFixed(c.dec).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${num} ${c.sym}`;
}
export const fmtCount = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',').replace(',0', '') + ' k' : String(n));

/** Carte d'une recette (grille ou défilement). */
export function recipeCard(r) {
  const c = S.creator(r.creator);
  const fav = S.isFav(r.id);
  if (r.kind === 'dish') return dishCard(r, c, fav);
  const badge = S.sponsorsOf(r).length ? '<span class="badge sponsor">Sponsorisé</span>' : S.isMine(r) ? '<span class="badge mine">Ma recette</span>' : '';
  return `<a class="rcard" href="#/r/${esc(r.id)}">
    <div class="ph"><img src="${S.src(r.photo)}" alt="${esc(r.title)}" loading="lazy" decoding="async">${badge}${r.video ? `<span class="vbadge" title="Vidéo">${icon('play', { size: 14, fill: true })}<span>Vidéo</span></span>` : ''}</div>
    <button class="iconbtn fav" data-fav="${esc(r.id)}" aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${heartIcon(fav)}</button>
    <div class="body">
      ${c ? `<div class="by"><img src="${c.avatar}" alt="">${esc(c.name)}</div>` : ''}
      <div class="title">${esc(r.title)}</div>
      <div class="meta">⏱ ${fmtTime(r.time)} · ${esc(r.difficulty)}${settings().hideLikes ? '' : ` · ❤ ${fmtCount(r.likes + (fav ? 1 : 0))}`}</div>
    </div>
  </a>`;
}

/** Carte d'un plat de restaurant (sans recette). */
function dishCard(r, c, fav) {
  return `<a class="rcard" href="#/r/${esc(r.id)}">
    <div class="ph"><img src="${S.src(r.photo)}" alt="${esc(r.title)}" loading="lazy" decoding="async"><span class="badge resto-b eat-${(S.eateryOf(c) || S.EATERIES.restaurant).id}">${(S.eateryOf(c) || S.EATERIES.restaurant).icon} ${(S.eateryOf(c) || S.EATERIES.restaurant).label}</span></div>
    <button class="iconbtn fav" data-fav="${esc(r.id)}" aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${heartIcon(fav)}</button>
    <div class="body">
      ${c ? `<div class="by"><img src="${c.avatar}" alt="">${esc(c.name)}</div>` : ''}
      <div class="title">${esc(r.title)}</div>
      <div class="meta">${r.price != null ? money(r.price, S.currencyOf(r)) + ' · ' : ''}${esc(r.category)}${settings().hideLikes ? '' : ` · ❤ ${fmtCount(r.likes + (fav ? 1 : 0))}`}</div>
    </div>
  </a>`;
}

/** Les boutons ❤ des cartes (délégation sur tout l'écran). */
export function bindFavs(root, onChange) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const on = S.toggleFav(b.dataset.fav);
    b.innerHTML = heartIcon(on);
    b.setAttribute('aria-label', on ? 'Retirer des favoris' : 'Ajouter aux favoris');
    toast(on ? 'Ajoutée à tes favoris' : 'Retirée de tes favoris');
    onChange?.(on);
  });
}

export const back = (fallback = '#/') => `<button class="iconbtn" data-back="${fallback}" aria-label="Retour">${icon('back')}</button>`;

// ---- Astuces de prise en main : chacune s'affiche jusqu'à ce qu'on la ferme (une fois par appareil) ----
const HINTS = 'doumouni.hints';
const seenHints = () => { try { return JSON.parse(localStorage.getItem(HINTS) || '[]'); } catch { return []; } };
export function hint(key, text) {
  if (seenHints().includes(key)) return '';
  return `<div class="hint" data-hint="${key}"><span class="ic">💡</span><span class="grow">${text}</span><button class="x" data-hintx="${key}" aria-label="Fermer l'astuce">✕</button></div>`;
}
export function bindHints(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hintx]');
    if (!b) return;
    const k = b.dataset.hintx;
    try { localStorage.setItem(HINTS, JSON.stringify([...new Set([...seenHints(), k])])); } catch { /* */ }
    b.closest('.hint').remove();
  });
}
export const hintSeen = (key) => seenHints().includes(key);
export function markHint(key) { try { localStorage.setItem(HINTS, JSON.stringify([...new Set([...seenHints(), key])])); } catch { /* */ } }
export function resetHints() { try { localStorage.removeItem(HINTS); } catch { /* */ } }
