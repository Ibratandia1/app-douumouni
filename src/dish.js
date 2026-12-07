// Fiche d'un plat de restaurant publié SANS recette : une vitrine (publicité) pour le restaurant.
import * as S from './store.js';
import { ALLERGENS, DIET_BY_ID, dietsOf, allergensOf } from './diet.js';
import { esc, $, toast, modal, closeModal, back, euro, money, fmtCount } from './ui.js';
import { heartIcon, icon } from './icons.js';
import { followBtn, bindFollow, go, rerender } from './app.js';
import { reviewsBlock } from './extras.js';
import { socialBar, bindSocialBar, bindDoubleTap } from './social.js';
import { tipSheet } from './wallet.js';
import { TOKENS } from './tokens.js';
import { loc, t } from './i18n.js';
import { isOpenNow, openNow, opensAt, WEEK, DAY_SHORT } from './rules.js';

/** Carte « Où goûter ce plat » : adresse, horaires, téléphone, itinéraire. */
const PAY = { cash: 'Espèces', card: 'Carte', interac: 'Virement Interac' };
const SERV = { onsite: 'Sur place', takeaway: 'À emporter', delivery: 'Livraison' };
/** Moyens de paiement et services (sur place, à emporter, livraison) */
function payServ(c) {
  const serv = (c.services || []).map((k) => SERV[k]).filter(Boolean);
  const pay = (c.payments || []).map((k) => PAY[k]).filter(Boolean);
  if (!serv.length && !pay.length) return '';
  return `${serv.length ? `<div class="ps-row"><span class="ps-l">🛍️</span><div class="chips wrap">${serv.map((x) => `<span class="chip sm">${x}</span>`).join('')}</div></div>` : ''}
    ${pay.length ? `<div class="ps-row"><span class="ps-l">💳</span><div class="chips wrap">${pay.map((x) => `<span class="chip sm">${x}</span>`).join('')}</div></div>` : ''}`;
}
/** Horaire semaine, aujourd'hui en gras */
function weekTable(c) {
  const s = c.schedule;
  if (!s || !Object.keys(s).length) return '';
  const today = new Date().getDay();
  return `<div class="wk-table">${WEEK.map((d) => `<div class="wk-row ${d === today ? 'today' : ''}"><span>${DAY_SHORT[d]}</span><span>${(s[d] || []).length ? s[d].map(([a, b]) => `${a}–${b}`).join(' · ') : 'Fermé'}</span></div>`).join('')}</div>`;
}
export function restoCard(c, { compact = false } = {}) {
  if (!c) return '';
  if (c.kind === 'homecook') {
    const DEL = { pickup: 'À récupérer chez le cuisinier', delivery: 'Livraison possible', both: 'À récupérer ou livraison' };
    return `<div class="card resto hc-card">
      <div class="row"><span class="resto-ic">🏠</span><div class="grow"><b>${esc(c.name)}</b>${c.address ? `<div class="small muted">${icon('pin', { size: 13 })} ${esc(c.address)}</div>` : ''}</div></div>
      ${c.hours ? `<div class="small resto-l">🗓️ <span>${esc(c.hours)}</span></div>` : ''}
      <div class="small resto-l">🛵 <span>${DEL[c.delivery] || DEL.pickup}</span></div>
      ${Number.isFinite(Number(c.lat)) && c.lat != null ? `<div class="small resto-l">📍 <a href="https://www.openstreetmap.org/?mlat=${Number(c.lat)}&mlon=${Number(c.lng)}#map=14/${Number(c.lat)}/${Number(c.lng)}" target="_blank" rel="noopener">${t('Voir la zone sur la carte')}</a></div>` : ''}
      ${(c.payments || []).length ? `<div class="ps-row"><span class="ps-l">💳</span><div class="chips wrap">${c.payments.map((k) => `<span class="chip sm">${PAY[k] || k}</span>`).join('')}</div></div>` : ''}
      ${weekTable(c)}
      ${compact ? '' : `<div class="two" style="margin-top:10px">${S.isMine({ creator: c.id }) ? '' : `<a class="btn" href="#/messages/${esc(c.id)}">${icon('comment', { size: 20 })}<span>Contacter</span></a>`}<a class="btn ghost" href="#/c/${esc(c.id)}">Tous ses plats</a></div>`}
      <p class="small muted hc-warn">Doumouni n’est qu’une vitrine : la commande et le paiement se font directement entre toi et le cuisinier.</p>
    </div>`;
  }
  const map = c.address ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(c.address)}` : '';
  return `<div class="card resto">
    <div class="row"><span class="resto-ic">${(S.eateryOf(c) || S.EATERIES.restaurant).icon}</span><div class="grow"><b>${esc(c.name)}</b>${c.address ? `<div class="small muted">${esc(c.address)}</div>` : ''}</div></div>
    ${openNow(c) == null ? '' : `<div class="small resto-l"><span class="open-chip ${openNow(c) ? 'on' : ''}">${openNow(c) ? 'Ouvert maintenant' : 'Fermé'}</span>${!openNow(c) && opensAt(c) ? ` <span class="muted">· ouvre à ${opensAt(c)}</span>` : ''}</div>`}
    ${c.schedule && Object.keys(c.schedule).length ? weekTable(c) : (c.hours ? `<div class="small resto-l"><span>${esc(c.hours)}</span></div>` : '')}
    ${payServ(c)}
    ${compact ? '' : `<div class="two" style="margin-top:10px">
      ${map ? `<a class="btn soft" href="${map}" target="_blank" rel="noopener">${icon('pin', { size: 20 })}<span>Itinéraire</span></a>` : ''}
      ${c.phone ? `<a class="btn soft" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${icon('phone', { size: 20 })}<span>Appeler</span></a>` : `<a class="btn ghost" href="#/c/${esc(c.id)}">Tous ses plats</a>`}
    </div>`}
  </div>`;
}

export function dishView(v, r) {
  const c = S.creator(r.creator);
  S.addHistory(r.id);
  const allergens = allergensOf(r);
  const diets = dietsOf(r);
  const rt = S.rating(r.id);
  v.innerHTML = `
    <div class="rhero ${r.video ? 'vid' : ''}">
      ${r.video
        ? `<video src="${S.src(r.video)}" poster="${S.src(r.photo)}" muted loop playsinline autoplay preload="auto"></video>`
        : `<img src="${S.src(r.photo)}" alt="${esc(r.title)}" fetchpriority="high">`}
      <div class="bar">${back('#/fil')}<button class="iconbtn" id="fav" aria-label="Favori">${heartIcon(S.isFav(r.id))}</button></div>
    </div>
    <div class="rbody">
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <span class="badge resto-b eat-${(S.eateryOf(c) || S.EATERIES.restaurant).id}">${(S.eateryOf(c) || S.EATERIES.restaurant).icon} ${(S.eateryOf(c) || S.EATERIES.restaurant).dish}</span>
        <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${esc(r.category)}</span>
        ${S.isMine(r) ? '<span class="badge mine">Mon plat</span>' : ''}
        ${diets.map((id) => `<span class="badge diet">${DIET_BY_ID[id].icon} ${DIET_BY_ID[id].label}</span>`).join('')}
      </div>
      <h1 style="margin-top:8px">${esc(r.title)}</h1>
      <p class="muted" style="margin:6px 0 0">${esc(r.desc)}</p>

      ${c ? `<div class="byline">
        <a href="#/c/${esc(c.id)}"><img src="${c.avatar}" alt=""></a>
        <a class="grow" href="#/c/${esc(c.id)}"><b>${esc(c.name)}</b><div class="small muted">${esc(c.handle)} · publié le ${new Date(r.created).toLocaleDateString(loc())}</div></a>
        ${!S.isMine(r) ? followBtn(c.id) : ''}
      </div>` : ''}

      ${socialBar(r)}
      <div class="facts">
        <div><b>${r.price != null ? money(r.price, S.currencyOf(r)) : '—'}</b>${c?.kind === 'homecook' ? 'prix indicatif' : 'au restaurant'}</div>
        <div><b>${esc(r.category)}</b>catégorie</div>
        ${rt ? `<div><b>⭐ ${rt.avg.toFixed(1).replace('.', ',')}</b>${rt.n} avis</div>` : `<div><b>${fmtCount(r.likes + (S.isFav(r.id) ? 1 : 0))}</b>favoris</div>`}
      </div>

      <div class="section"><h2>${c?.kind === 'homecook' ? 'Commander ce plat' : 'Où goûter ce plat'}</h2></div>
      ${restoCard(c)}

      ${r.avail && r.avail !== 'always' ? `<div class="card av-card small">🗓️ ${r.avail === 'order' ? 'Sur commande' : `Disponible : ${(r.availDays || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((n) => DAY_SHORT[n]).join(', ')}`}</div>` : ''}
      <div class="section"><h2>Allergènes</h2></div>
      <div class="card">
        ${allergens.length ? `<div class="chips wrap">${allergens.map((a) => `<span class="chip">${esc(ALLERGENS.find((x) => x.id === a)?.label || a)}</span>`).join('')}</div>` : '<p class="small" style="margin:0">Aucun allergène déclaré par le restaurant.</p>'}
        <p class="small muted" style="margin:8px 0 0">${c?.kind === 'homecook' ? 'Déclarés par le cuisinier. En cas d’allergie, demande-lui toujours confirmation avant de commander.' : 'Déclarés par le restaurant. En cas d\'allergie, demande toujours confirmation sur place.'}</p>
      </div>

      <div class="card center" style="margin-top:14px">
        <div class="end-ic">${icon('lock', { size: 26 })}</div>
        <p class="small muted" style="margin:4px 0 12px">${c?.kind === 'homecook' ? 'Fait maison : contacte le cuisinier pour commander.' : 'Le restaurant garde la recette secrète : viens le goûter sur place !'}</p>
        ${c && !S.isMine(r) ? `<div class="two"><button class="btn ghost" data-tip="${esc(c.id)}">${icon('coin', { size: 20 })}<span>Offrir des jetons</span></button><a class="btn ghost" href="#/c/${esc(c.id)}">Tous ses plats</a></div>` : ''}
        ${S.isMine(r) ? promoBlock(r) : ''}
        ${S.isMine(r) ? `<div class="two"><a class="btn ghost" href="#/modifier/${esc(r.id)}">${icon('edit', { size: 20 })}<span>Modifier</span></a><button class="btn ghost" id="del">${icon('trash', { size: 20 })}<span>Supprimer</span></button></div>` : ''}
      </div>
      <div id="avis"></div>
    </div>`;

  $('#fav', v).onclick = () => { toast(S.toggleFav(r.id) ? 'Ajoutée à tes favoris' : 'Retirée de tes favoris'); $('#fav', v).innerHTML = heartIcon(S.isFav(r.id)); };
  bindFollow(v);
  bindSocialBar(v, r, () => { $('#fav', v).innerHTML = heartIcon(S.isFav(r.id)); });
  const heroImg = $('.rhero img', v);
  if (heroImg) bindDoubleTap(heroImg.parentElement, r.id, { onLike: () => { $('#fav', v).innerHTML = heartIcon(true); const lb = $('[data-sb="like"]', v); if (lb) { lb.classList.add('on'); lb.innerHTML = `${heartIcon(true, 22)}<span>${fmtCount(r.likes + 1)}</span>`; } } });
  v.addEventListener('click', (e) => { const t = e.target.closest('[data-tip]'); if (t) tipSheet(t.dataset.tip); });
  const del = $('#del', v);
  if (del) del.onclick = () => {
    modal(`<h2>Supprimer « ${esc(r.title)} » ?</h2><p class="muted">Il disparaîtra de la plateforme. Cette action est définitive.</p>
      <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">Supprimer</button></div>`);
    $('#ok').onclick = () => { S.deleteMine(r.id); toast('Plat supprimé'); go('#/moi'); };
  };
  reviewsBlock($('#avis', v), r);
  const pb = $('#promo', v);
  if (pb) pb.onclick = () => {
    modal(`<h2>Mettre en avant « ${esc(r.title)} » ?</h2>
      <p class="muted">Ton plat apparaîtra en bonne place dans le fil de tout le monde pendant ${S.PROMO.days} jours, avec la mention « Sponsorisé ».</p>
      <div class="sim" style="margin-bottom:12px">Simulation : payé avec ${S.PROMO.cost} jetons de ton porte-monnaie (tu en as ${S.tokens()}).</div>
      <div class="two"><button class="btn ghost" data-close>Annuler</button>${S.tokens() >= S.PROMO.cost ? '<button class="btn" id="ok">Mettre en avant</button>' : '<a class="btn" href="#/jetons">Recharger mes jetons</a>'}</div>`);
    const ok = $('#ok');
    if (ok) ok.onclick = () => { if (S.promote(r.id)) { closeModal(); toast('Ton plat est mis en avant ★'); rerender(); } };
  };
}

/** Mise en avant payante (plats des restos). */
function promoBlock(r) {
  if (S.isPromoted(r.id)) return `<div class="promo-on small">★ Mis en avant jusqu'au ${new Date(S.promotedUntil(r.id)).toLocaleDateString(loc())}</div>`;
  return `<button class="btn soft block" id="promo" style="margin-bottom:8px">${icon('star', { size: 20 })}<span>Mettre en avant dans le fil</span></button>`;
}
