// Fil vertical plein écran (façon vidéos courtes) : une recette par écran, on glisse vers le haut.
// Vidéo du créateur si elle existe (lancée sans le son quand elle est à l'écran), sinon la photo du plat
// qui zoome lentement puis les photos des étapes qui défilent. « Voir la recette » ouvre la fiche sous la vidéo.
import * as S from './store.js';
import { esc, $, $$, toast, fmtTime, fmtCount, euro, money, hintSeen, markHint } from './ui.js';
import { go } from './app.js';
import { tipSheet } from './wallet.js';
import { TOKENS } from './tokens.js';
import { settings, canAutoplay } from './settings.js';
import { icon, heartIcon } from './icons.js';
import { commentsSheet, shareSheet, likeBurst } from './social.js';
import { isOpenNow, openNow, distanceKm } from './rules.js';

const BATCH = 4; // écrans préparés d'un coup (les suivants arrivent quand on approche de la fin)
const AD_EVERY = 8; // une publicité toutes les 8 recettes (maquette : la régie publicitaire viendra plus tard)
const adReel = () => `<section class="reel rv-ad" aria-label="Publicité">
  <div class="rv-ad-box">
    <span class="rv-ad-tag">Publicité</span>
    <div class="rv-ad-art">${icon('basket', { size: 54 })}</div>
    <b>Ici, une publicité</b>
    <p>Exemple d’emplacement : une marque ou un resto pourra s’afficher ici, toutes les 8 vidéos.</p>
    <span class="btn soft">En savoir plus</span>
    <span class="rv-ad-skip">Glisse vers le haut pour continuer</span>
  </div>
</section>`;
let here = null; // ma position (si je l'ai donnée pour « Les plus proches »)

const SLIDE_MS = 2600; // durée d'une photo dans le diaporama
let muted = null; // son des vidéos : réglage « Son activé par défaut », puis ce qu'on choisit (gardé d'une recette à l'autre)

export function feedView(v) {
  let tab = S.get().follows.length ? 'follow' : 'all';
  let io = null;
  let active = null; // écran affiché
  let slideTimer = null;
  document.documentElement.classList.add('reels');
  if (muted === null) muted = !settings().sound;
  const auto = canAutoplay();

  let near = false; // Restos : les plus proches d'abord
  const distOf = (r) => { const c = S.creator(r.creator); return here && c?.lat != null ? distanceKm(here, c) : null; };
  const list = () => {
    const all = [...S.visibleRecipes()].filter(S.suits).sort((a, b) => b.created.localeCompare(a.created) || b.likes - a.likes);
    if (tab === 'follow') return all.filter((r) => S.isFollowing(r.creator));
    let out = tab === 'restos' ? all.filter(S.fromEatery) : all; // restaurants et fast-foods
    if (tab === 'restos' && near && here) out = out.sort((a, b) => (distOf(a) ?? 1e9) - (distOf(b) ?? 1e9));
    // Plats mis en avant (payés par les restos) : en 2e position, puis toutes les 6 recettes
    const promo = S.promotedRecipes().filter(S.suits);
    if (promo.length && !(tab === 'restos' && near)) {
      out = out.filter((r) => !promo.includes(r));
      promo.forEach((p, i) => out.splice(Math.min(out.length, 1 + i * 6), 0, p));
    }
    return out;
  };

  const reel = (r) => {
    const c = S.creator(r.creator);
    const fav = S.isFav(r.id);
    const locked = !S.canRead(r);
    const photos = [r.photo, ...(locked ? [] : r.steps.map((s) => s.photo))].filter(Boolean).slice(0, 8);
    const nRev = S.commentCount(r.id);
    const media = r.video
      ? `<video class="rv-video" data-src="${S.src(r.video)}" poster="${S.src(r.photo)}" muted loop playsinline preload="none"></video>`
      : `<div class="rv-slides">${photos.map((p, i) => `<img class="${i ? '' : 'on'}" ${i ? `data-src="${S.src(p)}"` : `src="${S.src(p)}" loading="lazy"`} alt="${i ? `Étape ${i}` : esc(r.title)}" decoding="async">`).join('')}
          ${photos.length > 1 ? `<div class="rv-bars">${photos.map((_, i) => `<span class="${i ? '' : 'on'}"></span>`).join('')}</div>` : ''}</div>`;
    return `<section class="reel" data-id="${esc(r.id)}">
      <div class="rv-media" data-toggle>${media}<div class="rv-paused" aria-hidden="true">▶</div></div>
      <div class="rv-shade"></div>
      <div class="rv-rail">
        <button data-like="${esc(r.id)}" aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}"><span class="ic">${heartIcon(fav, 26)}</span><span class="n">${settings().hideLikes ? 'J’aime' : fmtCount(r.likes + (fav ? 1 : 0))}</span></button>
        <button data-avis="${esc(r.id)}" aria-label="Commentaires"><span class="ic">${icon('comment', { size: 25 })}</span><span class="n">${nRev}</span></button>
        ${S.isMine(r) ? '' : `<button data-tipc="${esc(c.id)}" aria-label="Offrir des jetons"><span class="ic">${TOKENS.icon}</span><span class="n">Offrir</span></button>`}
        <button data-share="${esc(r.id)}" aria-label="Partager"><span class="ic">${icon('share', { size: 24 })}</span><span class="n">${S.shareCount(r.id) || 'Partager'}</span></button>
        ${r.video ? `<button data-sound aria-label="Son"><span class="ic">${icon(muted ? 'mute' : 'volume', { size: 24 })}</span></button>` : ''}
      </div>
      <div class="rv-info">
        <div class="row rv-by">
          <a href="#/c/${esc(c.id)}"><img src="${c.avatar}" alt="" loading="lazy"></a>
          <a href="#/c/${esc(c.id)}" class="grow"><b>${esc(c.name)}</b></a>
          ${S.isMine(r) ? '<span class="badge mine">Moi</span>' : `<button class="rv-follow ${S.isFollowing(c.id) ? 'on' : ''}" data-follow="${esc(c.id)}">${S.isFollowing(c.id) ? '✓ Suivi' : '＋ Suivre'}</button>`}
        </div>
        <h2>${esc(r.title)}</h2>
        ${S.isPromoted(r.id) ? '<span class="badge sponsor rv-sp">Sponsorisé</span>' : ''}
        ${r.kind === 'dish'
          ? `<div class="rv-meta eat-${(S.eateryOf(S.creator(r.creator)) || S.EATERIES.restaurant).id}">${(S.eateryOf(S.creator(r.creator)) || S.EATERIES.restaurant).icon} ${(S.eateryOf(S.creator(r.creator)) || S.EATERIES.restaurant).dish}${r.price != null ? ' · ' + money(r.price, S.currencyOf(r)) : ''}${S.creator(r.creator)?.city ? ' · ' + esc(S.creator(r.creator).city) : ''}</div>
             ${openLine(r)}
             <button class="rv-open" data-open="${esc(r.id)}">Voir le plat ▲</button>`
          : `<div class="rv-chips"><span>⏱ ${fmtTime(r.time)}</span><span>${esc(r.difficulty)}</span><span>${r.steps.length} étapes</span></div>
             <button class="rv-open" data-open="${esc(r.id)}">Voir la recette ▲</button>`}
      </div>
    </section>`;
  };

  const stopSlides = () => { clearInterval(slideTimer); slideTimer = null; };
  const startSlides = (el) => {
    stopSlides();
    const imgs = $$('.rv-slides img', el);
    const bars = $$('.rv-bars span', el);
    if (imgs.length < 2 || el.classList.contains('paused')) return;
    let i = imgs.findIndex((x) => x.classList.contains('on'));
    slideTimer = setInterval(() => {
      imgs[i].classList.remove('on');
      i = (i + 1) % imgs.length;
      const img = imgs[i];
      if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
      img.classList.add('on');
      bars.forEach((b, k) => b.classList.toggle('on', k <= i));
    }, SLIDE_MS);
  };

  /** Une recette arrive à l'écran : on lance sa vidéo (ou son diaporama), on arrête l'ancienne. */
  const activate = (el) => {
    if (active === el) return;
    if (active) { const ov = $('video', active); ov?.pause(); }
    active = el;
    stopSlides();
    if (!el) return;
    el.classList.remove('paused');
    const vid = $('video', el);
    if (vid) {
      if (vid.dataset.src) { vid.src = vid.dataset.src; delete vid.dataset.src; }
      vid.muted = muted;
      if (!auto) { el.classList.add('paused'); return; } // lecture automatique coupée : on touche pour lancer
      vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); });
    } else startSlides(el);
    // Préparer la suivante (affichage immédiat quand on glisse)
    const next = el.nextElementSibling;
    if (next) { const nv = $('video[data-src]', next); if (nv) { nv.preload = 'metadata'; nv.src = nv.dataset.src; delete nv.dataset.src; } const ni = $('.rv-slides img[data-src]', next); if (ni) { ni.src = ni.dataset.src; delete ni.dataset.src; } }
  };

  /** « Ouvert maintenant » / « Fermé » et la distance, pour un plat de resto. */
  const openLine = (r) => {
    const c = S.creator(r.creator);
    const open = openNow(c);
    const d = distOf(r);
    if (open == null && d == null) return '';
    return `<div class="rv-open-state">${open == null ? '' : `<span class="dot ${open ? 'on' : ''}"></span>${open ? 'Ouvert maintenant' : 'Fermé'}`}${d != null ? `<span>${open == null ? '' : ' · '}à ${d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)} km</span>` : ''}</div>`;
  };

  let items = [], shown = 0, more = null;
  /** Ajoute les écrans suivants (chargement progressif : le fil reste léger même avec beaucoup de recettes). */
  const addBatch = () => {
    const box = $('.reels', v);
    if (!box || shown >= items.length) return;
    const next = items.slice(shown, shown + BATCH);
    const end = $('.rv-end', box);
    // Emplacement publicitaire (maquette) : un écran « Publicité » toutes les 8 recettes
    end.insertAdjacentHTML('beforebegin', next.map((r, j) => reel(r) + ((shown + j + 1) % AD_EVERY === 0 ? adReel() : '')).join(''));
    shown += next.length;
    $$('.reel:not([data-obs])', box).forEach((el) => { el.dataset.obs = '1'; io.observe(el); });
    if (shown < items.length) { const watch = box.children[box.children.length - 3]; if (watch) more.observe(watch); }
  };

  const draw = () => {
    items = list();
    shown = 0;
    more?.disconnect();
    io?.disconnect();
    active = null;
    stopSlides();
    v.innerHTML = `
      <div class="rv-top">
        <button class="${tab === 'all' ? 'on' : ''}" data-tab="all">Pour toi</button>
        <button class="${tab === 'follow' ? 'on' : ''}" data-tab="follow">Suivis</button>
        <button class="${tab === 'restos' ? 'on' : ''}" data-tab="restos">Où manger</button>
        <a href="#/recherche" class="rv-search" aria-label="Chercher">${icon('search', { size: 24 })}</a>
      </div>
      ${hintSeen('feed') ? '' : `<div class="rv-hint" role="dialog" aria-label="Comment utiliser le fil">
        <div class="rv-hint-box">
          <div class="rv-g"><span class="rv-gi">↑</span><span><b>Glisse vers le haut</b><br>pour la recette suivante</span></div>
          <div class="rv-g"><span class="rv-gi">${icon('heart', { size: 22, fill: true })}</span><span><b>Touche deux fois</b><br>pour aimer</span></div>
          <div class="rv-g"><span class="rv-gi">${icon('comment', { size: 22 })}</span><span><b>Commente, offre, partage</b><br>avec les boutons à droite</span></div>
          <button class="btn block" data-hintok>C’est compris</button>
        </div></div>`}
      ${tab === 'restos' ? `<button class="rv-near ${near ? 'on' : ''}" data-near>${icon('pin', { size: 16 })}<span>${near ? 'Les plus proches' : 'Trier par distance'}</span></button>` : ''}
      <div class="reels">
        ${items.length
          ? `<section class="reel rv-end"><div class="empty"><div class="big">${icon('check', { size: 38 })}</div><p>Tu as tout vu !<br>${tab === 'follow' ? 'Suis d’autres créateurs pour remplir ton fil.' : tab === 'restos' ? 'Reviens bientôt pour les nouveaux plats des restaurants et de la cuisine maison.' : 'Reviens bientôt pour les nouvelles recettes.'}</p></div></section>`
          : tab === 'restos'
            ? `<section class="reel rv-end"><div class="empty"><div class="big">${icon('plate', { size: 38 })}</div><p>Aucun resto pour l’instant.<br>Les plats des restaurants, des fast-foods et de la cuisine maison apparaîtront ici.</p></div></section>`
            : `<section class="reel rv-end"><div class="empty"><div class="big">${icon('user', { size: 38 })}</div><p>Tu ne suis encore personne.<br>Passe sur « Pour toi » et touche « Suivre » sur les créateurs que tu aimes.</p></div></section>`}
      </div>`;
    io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting && e.intersectionRatio >= 0.6) activate(e.target);
    }, { threshold: [0.6] });
    more = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { more.disconnect(); addBatch(); } }, { rootMargin: '200% 0px' });
    if (items.length) addBatch();
    else $$('.reel', v).forEach((el) => io.observe(el));
    const endEl = $('.rv-end', v);
    if (endEl && items.length) io.observe(endEl);
  };

  const open = (id) => {
    const vid = active && $('video', active);
    const t = vid && !vid.paused ? Math.floor(vid.currentTime * 10) / 10 : null;
    go(`#/r/${id}${t != null ? `?t=${t}` : ''}`);
  };

  v.addEventListener('click', async (e) => {
    const t = e.target.closest('button, [data-toggle]');
    if (!t) return;
    const el = t.closest('.reel');
    if (t.hasAttribute('data-hintok')) { markHint('feed'); t.closest('.rv-hint').remove(); return; }
    if (t.dataset.tab) { tab = t.dataset.tab; window.scrollTo(0, 0); draw(); }
    else if (t.hasAttribute('data-near')) {
      if (near) { near = false; draw(); return; }
      if (!navigator.geolocation) { toast('Ton téléphone ne donne pas sa position.'); return; }
      toast('Recherche de ta position…');
      navigator.geolocation.getCurrentPosition(
        (p) => { here = { lat: p.coords.latitude, lng: p.coords.longitude }; near = true; window.scrollTo(0, 0); draw(); },
        () => toast('Position refusée : autorise-la pour voir les restos les plus proches.'),
        { maximumAge: 600000, timeout: 10000 },
      );
    }
    else if (t.hasAttribute('data-toggle')) {
      // Double toucher = j'aime (grand cœur) ; un seul toucher = pause / reprise
      const now = Date.now();
      if (now - lastTap < 300 && tapEl === el) {
        clearTimeout(tapTimer); lastTap = 0;
        likeBurst(t, e.clientX, e.clientY);
        const id = el.dataset.id;
        if (!S.isFav(id)) {
          S.toggleFav(id);
          const lb = $('[data-like]', el), r = S.recipe(id);
          $('.ic', lb).innerHTML = heartIcon(true, 26);
          if (!settings().hideLikes) $('.n', lb).textContent = fmtCount(r.likes + 1);
          lb.classList.remove('pop'); void lb.offsetWidth; lb.classList.add('pop');
        }
        return;
      }
      lastTap = now; tapEl = el;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => togglePause(el), 300);
      return;
    }
    if (t.dataset.like) {
      const on = S.toggleFav(t.dataset.like);
      const r = S.recipe(t.dataset.like);
      $('.ic', t).innerHTML = heartIcon(on, 26);
      if (!settings().hideLikes) $('.n', t).textContent = fmtCount(r.likes + (on ? 1 : 0));
      t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
      toast(on ? 'Ajoutée à tes favoris' : 'Retirée de tes favoris');
    } else if (t.dataset.avis) commentsSheet(S.recipe(t.dataset.avis), (n) => { $('.n', t).textContent = n; });
    else if (t.dataset.tipc) tipSheet(t.dataset.tipc);
    else if (t.dataset.open) open(t.dataset.open);
    else if (t.hasAttribute('data-sound')) {
      muted = !muted;
      $$('video', v).forEach((x) => (x.muted = muted));
      $$('[data-sound] .ic', v).forEach((x) => (x.innerHTML = icon(muted ? 'mute' : 'volume', { size: 24 })));
      if (!muted) $('video', el)?.play().catch(() => {});
    } else if (t.dataset.follow) {
      const was = S.followRequested(t.dataset.follow);
      const on = S.toggleFollow(t.dataset.follow);
      $$(`[data-follow="${t.dataset.follow}"]`, v).forEach((b) => { b.textContent = on === 'requested' ? 'Demandé' : on ? '✓ Suivi' : '＋ Suivre'; b.classList.toggle('on', !!on); });
      toast(on === 'requested' ? 'Compte privé : demande envoyée' : was ? 'Demande annulée' : on ? 'Ses nouvelles recettes apparaîtront dans ton fil' : 'Tu ne suis plus ce créateur');
    } else if (t.dataset.share) shareSheet(S.recipe(t.dataset.share), (n) => { $('.n', t).textContent = n; });
  });

  let lastTap = 0, tapEl = null, tapTimer = null;
  function togglePause(el) {
    const vid = $('video', el);
    const paused = !el.classList.contains('paused');
    el.classList.toggle('paused', paused);
    if (vid) { if (vid.dataset.src) { vid.src = vid.dataset.src; delete vid.dataset.src; } paused ? vid.pause() : vid.play().catch(() => {}); }
    else paused ? stopSlides() : startSlides(el);
  }

  // Glisser vers le haut sur « Voir la recette » l'ouvre aussi
  let y0 = null;
  v.addEventListener('touchstart', (e) => { y0 = e.target.closest('[data-open]') ? e.touches[0].clientY : null; }, { passive: true });
  v.addEventListener('touchend', (e) => {
    if (y0 == null) return;
    const b = e.target.closest('[data-open]');
    if (b && y0 - e.changedTouches[0].clientY > 30) open(b.dataset.open);
    y0 = null;
  });

  // Glisser de droite à gauche (ou l'inverse) : onglet suivant (Pour toi → Suivis → Restos)
  const TAB_ORDER = ['all', 'follow', 'restos'];
  let sx = null, sy = null, st = 0, lx = 0, ly = 0;
  v.addEventListener('touchstart', (e) => { sx = lx = e.touches[0].clientX; sy = ly = e.touches[0].clientY; st = Date.now(); }, { passive: true });
  v.addEventListener('touchmove', (e) => { lx = e.touches[0].clientX; ly = e.touches[0].clientY; }, { passive: true });
  // Sur téléphone, le navigateur peut « annuler » le geste s'il commence à défiler : on regarde aussi ce cas
  const swipeEnd = () => {
    if (sx == null) return;
    const dx = lx - sx;
    const dy = ly - sy;
    sx = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - st > 800) return; // geste surtout horizontal et rapide
    const n = TAB_ORDER.indexOf(tab) + (dx < 0 ? 1 : -1);
    if (n < 0 || n >= TAB_ORDER.length) return;
    tab = TAB_ORDER[n];
    window.scrollTo(0, 0);
    draw();
  };
  v.addEventListener('touchend', swipeEnd);
  v.addEventListener('touchcancel', swipeEnd);

  // En quittant l'écran : tout s'arrête (vidéo, diaporama, défilement par écran)
  const stopAll = () => {
    io?.disconnect();
    stopSlides();
    $$('video', v).forEach((x) => x.pause());
    document.documentElement.classList.remove('reels');
    window.removeEventListener('hashchange', stopAll);
  };
  window.addEventListener('hashchange', stopAll);
  draw();
}
