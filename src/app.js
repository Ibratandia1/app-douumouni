// Point d'entrée : navigation entre les écrans (adresse #/...).
import * as S from './store.js';
import { CATEGORIES, DIFFICULTIES, formatQty, stepMinutes, timesOf, isDish, mealOfHour } from './rules.js';
import { dishView, restoCard } from './dish.js';
import { socialBar, bindSocialBar, bindDoubleTap } from './social.js';
import { notifsView, messagesView, threadView, challengeView, bellCount, msgCount } from './inbox.js';
import { DIETS, DIET_BY_ID, dietsOf } from './diet.js';
import { fridgeView } from './fridge.js';
import { esc, $, $$, toast, modal, closeModal, fmtTime, euro, money, fmtCount, recipeCard, bindFavs, back, hint, bindHints } from './ui.js';
import { meView, authView, followListView } from './account.js';
import { feedView } from './feed.js';
import { walletView, tipSheet, unlockSheet } from './wallet.js';
import { TOKENS, tok } from './tokens.js';
import { cookMode, reviewsBlock, onboarding } from './extras.js';

import { startI18n, loc, t } from './i18n.js';
import { recipeShopSheet } from './shopping.js';
import { applySettings, settings } from './settings.js';
import { icon, heartIcon } from './icons.js';

// Écrans peu utilisés chargés à la demande (démarrage plus rapide), puis préparés en arrière-plan.
const LAZY = { publish: () => import('./publish.js'), settings: () => import('./settingsView.js'), help: () => import('./help.js'), support: () => import('./support.js') };
const lazy = (mod, name) => (v, ...args) => LAZY[mod]().then((m) => { if (v.isConnected) m[name](v, ...args); });
const publishView = lazy('publish', 'publishView');
const settingsView = lazy('settings', 'settingsView');
const termsView = lazy('settings', 'termsView');
const privacyView = lazy('settings', 'privacyView');
const rulesView = lazy('settings', 'rulesView');
const aboutView = lazy('settings', 'aboutView');
const helpView = lazy('help', 'helpView');
const supportView = lazy('support', 'supportView');
const brandsView = lazy('support', 'brandsView');

applySettings(); // thème, taille du texte, animations : avant le premier affichage
// Barre du bas : icônes SVG (identiques sur tous les téléphones)
for (const [tab, ic] of [['home', 'home'], ['feed', 'play'], ['publish', 'plus'], ['favs', 'heart'], ['me', 'user']]) {
  const el = document.querySelector(`#tabs [data-tab="${tab}"] .ic`);
  if (el) el.innerHTML = icon(ic, { size: tab === 'publish' ? 24 : 24 });
}

// Traductions et photos prêtes avant le premier écran (sans « await » au niveau principal : compatible avec les iPhone plus anciens)
const ready = Promise.all([startI18n(), S.initStore()]);
let started = false;
let currentView = $('#view');

const ROUTES = [
  [/^\/$/, homeView, 'home'],
  [/^\/fil$/, feedView, 'feed'],
  [/^\/recherche$/, searchView, 'home'],
  [/^\/frigo$/, fridgeView, 'home'],
  [/^\/notifs$/, notifsView, 'home'],
  [/^\/messages$/, messagesView, 'me'],
  [/^\/(suivis|followers)$/, followListView, 'me'],
  [/^\/messages\/([\w-]+)$/, threadView, 'me'],
  [/^\/r\/([\w-]+)$/, recipeView, null],
  [/^\/c\/([\w-]+)$/, creatorView, null],
  [/^\/favoris$/, favsView, 'favs'],
  [/^\/courses$/, (v) => meView(v, null, { tab: 'courses' }), 'me'],
  [/^\/moi$/, meView, 'me'],
  [/^\/compte$/, authView, 'me'],
  [/^\/jetons$/, walletView, 'me'],
  [/^\/publier$/, publishView, 'publish'],
  [/^\/modifier\/([\w-]+)$/, publishView, 'publish'],
  [/^\/soutenir\/([\w-]+)$/, supportView, null],
  [/^\/marques$/, brandsView, 'me'],
  [/^\/parametres$/, settingsView, 'me'],
  [/^\/parametres\/([\w-]+)$/, settingsView, 'me'],
  [/^\/conditions$/, termsView, 'me'],
  [/^\/confidentialite$/, privacyView, 'me'],
  [/^\/regles$/, rulesView, 'me'],
  [/^\/apropos$/, aboutView, 'me'],
  [/^\/aide$/, helpView, 'me'],
];

// Mode démonstration : dans un compte fictif, un bandeau le rappelle et permet de revenir à son compte
function demoBar() {
  const on = S.inDemo();
  let bar = document.getElementById('demobar');
  if (!on) { bar?.remove(); return; }
  if (bar) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="demobar" class="demobar" role="status"><span class="grow">${esc(t('Compte fictif :'))} <b data-notr>${esc(S.account().name)}</b></span><a class="btn sm" href="#/parametres/aide?demo=1">${esc(t('Actions'))}</a><button class="btn sm" id="demobk">${esc(t('Revenir à mon compte'))}</button></div>`);
  document.getElementById('demobk').onclick = () => { S.leaveDemo(); location.hash = '#/moi'; location.reload(); };
}

function route() {
  const [path, query = ''] = (location.hash.slice(1) || '/').split('?');
  const params = Object.fromEntries(new URLSearchParams(query));
  closeModal();
  for (const [re, fn, tab] of ROUTES) {
    const m = path.match(re);
    if (!m) continue;
    $$('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
    // Retour en arrière : on retrouve l'écran là où on l'avait laissé
    const key = location.hash || '#/';
    if (lastKey) scrollMemo.set(lastKey, window.scrollY);
    const isBack = trail.length > 1 && trail[trail.length - 2] === key;
    if (isBack) trail.pop(); else if (trail[trail.length - 1] !== key) trail.push(key);
    if (trail.length > 50) trail.shift();
    lastKey = key;
    document.documentElement.classList.remove('reels'); // seul le fil défile écran par écran
    const fresh = currentView.cloneNode(false); // on repart d'un écran vide (anciens écouteurs effacés)
    currentView.replaceWith(fresh);
    currentView = fresh;
    if (!navigator.onLine && !offlineOk(path, m[1])) offlineView(fresh); else fn(fresh, m[1], params);
    demoBar();
    fresh.classList.add('view-in'); // apparition douce
    const y = isBack ? scrollMemo.get(key) || 0 : 0;
    window.scrollTo(0, y);
    if (y) requestAnimationFrame(() => window.scrollTo(0, y)); // après le chargement du fil
    return;
  }
  location.hash = '#/';
}
export const go = (h) => (location.hash = h);
const scrollMemo = new Map();
const trail = [];
let lastKey = null;

window.addEventListener('hashchange', () => { if (started) route(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-back]');
  if (!b) return;
  if (history.length > 1) history.back();
  else go(b.dataset.back);
});

// ---------------------------------------------------------------------------
const dot = (n) => (n ? `<span class="dot-n">${Math.min(n, 9)}${n > 9 ? '+' : ''}</span>` : '');
function homeView(v) {
  const all = S.visibleRecipes();
  const popular = [...all].sort((a, b) => b.likes - a.likes).slice(0, 6);
  const fresh = [...all].sort((a, b) => b.created.localeCompare(a.created));
  // « À la une » : seulement les marques qui ont payé cette formule
  const withSp = all.filter((r) => S.canRead(r) && S.sponsorsOf(r).some((x) => S.campaign(x.id)?.plan === 'une'));
  const sponsored = withSp[new Date().getDate() % (withSp.length || 1)]; // une recette à la une par jour
  // Selon l'heure : petit-déjeuner, déjeuner, goûter (desserts), apéritif, dîner, petite faim de nuit
  const now = new Date();
  const meal = mealOfHour(now.getHours() + now.getMinutes() / 60);
  const forNow = [...new Set(meal.cats.flatMap((k) => all.filter((r) => r.category === k).sort((a, b) => b.likes - a.likes)))].slice(0, 8);
  v.innerHTML = `
    <div class="brand-bar">
      <span class="logo" aria-hidden="true">${icon('chef', { size: 20 })}</span><span class="wordmark">Doumouni</span>
      <a class="topic badge-host ${msgCount() ? 'has' : ''}" href="#/messages" aria-label="Messages">${icon('chat', { size: 24 })}${dot(msgCount())}</a>
      <a class="topic badge-host ${bellCount() ? 'has' : ''}" href="#/notifs" aria-label="Notifications">${icon('bell', { size: 24 })}${dot(bellCount())}</a>
    </div>
    <a class="moment" href="#/recherche?cat=${encodeURIComponent(meal.cats[0])}">${icon(meal.icon, { size: 18 })}<span>${meal.hello}</span></a>
    <h1 class="hero-title">Trouve la bonne recette</h1>
    <p class="muted small" style="margin:0 0 12px">Des recettes vérifiées : quantités précises et étapes claires.</p>
    <form class="searchbar" id="q"><input type="search" name="q" placeholder="Un plat, un ingrédient, un créateur…" enterkeyhint="search" aria-label="Chercher une recette"></form>
    <div class="chips" style="margin-top:12px">
      ${CATEGORIES.map((c) => `<a class="chip" href="#/recherche?cat=${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}
    </div>
    ${forNow.length ? `<div class="section"><h2>${meal.title}</h2><a class="small see-all" href="#/recherche?cat=${encodeURIComponent(meal.cats[0])}">Voir tout</a></div>
    <div class="hscroll">${forNow.map(recipeCard).join('')}</div>` : ''}

    <a class="card row cta" href="#/frigo">
      <span class="cta-ic">${icon('basket', { size: 24 })}</span>
      <span class="grow"><b>Avec ce que j'ai</b><span class="small muted">Dis-moi tes ingrédients, je te montre les recettes proches.</span></span>
      <span class="muted">›</span>
    </a>

    <div class="section"><h2>Les plus aimées</h2></div>
    <div class="hscroll">${popular.map(recipeCard).join('')}</div>

    ${sponsored ? sponsoredSlot(sponsored) : ''}

    <div class="section"><h2>Créateurs</h2></div>
    <div class="hscroll">
      ${S.creators().filter((c) => S.privacyOf(c.id).suggest !== false).map((c) => `<a class="creator-chip" href="#/c/${c.id}"><img src="${c.avatar}" alt="" loading="lazy" decoding="async"><span>${esc(S.eateryOf(c) ? c.name : c.name.split(' ')[0])}</span></a>`).join('')}
    </div>

    <div class="section"><h2>Nouveautés</h2></div>
    <div class="grid">${fresh.map(recipeCard).join('')}</div>`;
  $('#q', v).addEventListener('submit', (e) => {
    e.preventDefault();
    go('#/recherche?q=' + encodeURIComponent(e.target.q.value.trim()));
  });
  bindFavs(v);
  bindHints(v);
}

/** Emplacement « Sponsorisé » de l'accueil (maquette). */
function sponsoredSlot(r) {
  const list = S.sponsorsOf(r).map((x) => ({ s: S.sponsor(x.id), ing: r.ingredients[x.ing] }));
  return `<div class="section"><h2>À la une</h2><span class="badge sponsor">Sponsorisé</span></div>
    <a class="card row" href="#/r/${r.id}" style="padding:12px">
      <img src="${S.src(r.photo)}" alt="" loading="lazy" decoding="async" style="width:96px;height:72px;object-fit:cover;border-radius:12px;flex:none">
      <div class="grow">
        <div style="font-weight:700">${esc(r.title)}</div>
        <div class="small muted">${list.map(({ s, ing }) => `${esc(ing.name)} · ${esc(s.brand)}`).join('<br>')}</div>
      </div>
      <div class="row" style="gap:4px">${list.map(({ s }) => `<div class="brand-dot" style="background:${s.color};width:30px;height:30px;font-size:.8rem">${esc(s.brand[0])}</div>`).join('')}</div>
    </a>`;
}

// ---------------------------------------------------------------------------
function searchView(v, _, params) {
  const f = { q: params.q || '', category: params.cat || '', maxTime: 0, difficulty: '', diets: S.diet(), allergies: S.allergies() };
  v.innerHTML = `
    <div class="top"><h1>Chercher</h1></div>
    <form class="searchbar" id="sf"><input type="search" name="q" value="${esc(f.q)}" placeholder="Un plat, un ingrédient, un créateur…" enterkeyhint="search" aria-label="Chercher"></form>
    <div class="chips" style="margin-top:12px" id="fc">
      <button class="chip" data-cat="">Tout</button>
      ${CATEGORIES.map((c) => `<button class="chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>
    <div class="chips" id="ft">
      ${[0, 15, 30, 60].map((t) => `<button class="chip" data-time="${t}">${t ? '≤ ' + t + ' min' : 'Tous les temps'}</button>`).join('')}
      ${DIFFICULTIES.map((d) => `<button class="chip" data-diff="${d}">${d}</button>`).join('')}
    </div>
    <div class="chips" id="fd">${DIETS.map((d) => `<button class="chip" data-diet="${d.id}">${d.icon} ${d.label}</button>`).join('')}</div>
    <a class="small fridge-link" href="#/frigo">${icon('basket', { size: 16 })}<span>Chercher avec les ingrédients que j'ai</span></a>
    <p class="muted small" id="count"></p>
    <div class="grid" id="res"></div>`;
  const input = $('input', v);
  const draw = () => {
    $$('#fc .chip', v).forEach((b) => b.classList.toggle('on', b.dataset.cat === f.category));
    $$('#ft [data-time]', v).forEach((b) => b.classList.toggle('on', +b.dataset.time === f.maxTime));
    $$('#ft [data-diff]', v).forEach((b) => b.classList.toggle('on', b.dataset.diff === f.difficulty));
    $$('#fd [data-diet]', v).forEach((b) => b.classList.toggle('on', f.diets.includes(b.dataset.diet)));
    const list = S.search(f.q, f);
    $('#count', v).textContent = list.length ? `${list.length} recette${list.length > 1 ? 's' : ''}` : '';
    $('#res', v).innerHTML = list.length
      ? list.map(recipeCard).join('')
      : `<div class="empty" style="grid-column:1/-1"><div class="big">${icon('search', { size: 38 })}</div><p>Aucune recette ne correspond.<br>Essaie un autre mot, ou un ingrédient (« tomate », « chocolat »…).</p></div>`;
  };
  input.addEventListener('input', () => {
    f.q = input.value;
    draw();
    history.replaceState(null, '', '#/recherche' + (f.q ? '?q=' + encodeURIComponent(f.q) : ''));
  });
  $('#sf', v).addEventListener('submit', (e) => {
    e.preventDefault();
    input.blur();
  });
  v.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    if (b.dataset.cat !== undefined) f.category = b.dataset.cat;
    if (b.dataset.time !== undefined) f.maxTime = +b.dataset.time;
    if (b.dataset.diff !== undefined) f.difficulty = f.difficulty === b.dataset.diff ? '' : b.dataset.diff;
    if (b.dataset.diet !== undefined) f.diets = S.toggleDiet(b.dataset.diet);
    draw();
  });
  bindFavs(v);
  draw();
  if (!f.q && !f.category) input.focus();
}

// ---------------------------------------------------------------------------
function recipeView(v, id, params = {}) {
  const r = S.recipe(id);
  if (!r) {
    v.innerHTML = `${back()}<div class="empty"><div class="big">${icon('plate', { size: 38 })}</div><p>Cette recette n'existe plus.</p></div>`;
    return;
  }
  if (isDish(r)) { dishView(v, r); return; } // plat de restaurant sans recette
  const c = S.creator(r.creator);
  S.addHistory(r.id);
  let servings = r.servings;
  const readable = S.canRead(r);
  const done = new Set();

  const ingHTML = () => {
    const k = servings / r.servings;
    return r.ingredients
      .map((ing, i) => {
        const sp = S.sponsorFor(r, i);
        const inList = S.inShopping(`${r.id}:${i}`);
        return `<li data-ing="${i}" class="${done.has(i) ? 'done' : ''}">
          <span class="q">${esc(formatQty(ing.qty, ing.unit, k))}</span>
          <span class="grow"><span class="n">${esc(ing.name)}</span>
            ${sp ? `<span class="sp"><button class="badge sponsor" data-brand="${i}" style="border:0;cursor:pointer">${esc(sp.brand)} · Sponsorisé ⓘ</button></span>` : ''}
          </span>
          <button class="ing-add ${inList ? 'on' : ''}" data-addi="${i}" aria-pressed="${inList}" aria-label="${inList ? 'Retirer de ma liste de courses' : 'Je n’en ai pas : ajouter à ma liste'}">${icon(inList ? 'check' : 'cart', { size: 18 })}</button>
        </li>`;
      })
      .join('');
  };

  const nSp = S.sponsorsOf(r).length;
  const tm = timesOf(r);
  const myNote = S.note(r.id);
  v.innerHTML = `
    <div class="rhero">
      <img src="${S.src(r.photo)}" alt="${esc(r.title)}" fetchpriority="high">
      ${r.video ? `<button class="vtoggle" id="vtoggle" type="button">${icon('play', { size: 18 })}<span>Voir la vidéo</span></button>` : ''}
      <div class="bar">${back('#/fil')}<button class="iconbtn" id="fav" aria-label="Favori">${heartIcon(S.isFav(r.id))}</button></div>
    </div>
    <div class="rbody">
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${esc(r.category)}</span>
        ${S.isMine(r) ? '<span class="badge mine">Ma recette</span>' : ''}
        ${dietsOf(r).map((id) => `<button class="badge diet" data-dietinfo>${DIET_BY_ID[id].icon} ${DIET_BY_ID[id].label}</button>`).join('')}
      </div>
      <h1 style="margin-top:8px">${esc(r.title)}</h1>
      <p class="muted" style="margin:6px 0 0">${esc(r.desc)}</p>

      <div class="facts ${tm.prep != null ? 'four' : ''}">
        ${tm.prep != null
          ? `<div><b>${fmtTime(tm.prep)}</b>préparation</div><div><b>${tm.cook ? fmtTime(tm.cook) : 'Aucune'}</b>cuisson</div>`
          : `<div><b>${fmtTime(r.time)}</b>au total</div>`}
        <div><b>${esc(r.difficulty)}</b>difficulté</div>
        ${S.rating(r.id) ? `<div data-scroll="avis" style="cursor:pointer"><b>⭐ ${S.rating(r.id).avg.toFixed(1).replace('.', ',')}</b>${S.rating(r.id).n} avis</div>` : `<div><b>${fmtCount(r.likes + (S.isFav(r.id) ? 1 : 0))}</b>favoris</div>`}
      </div>

      ${readable ? `
      <div class="section"><h2>Ingrédients</h2>
        <div class="servings"><button id="minus" aria-label="Moins de personnes">−</button><b id="serv">${servings} pers.</b><button id="plus" aria-label="Plus de personnes">+</button></div>
      </div>
      <div class="card" style="padding:4px 16px">
        <ul class="ings" id="ings">${ingHTML()}</ul>
      </div>
      <p class="small muted" style="margin:6px 2px 0">Touche un ingrédient pour le cocher quand tu l'as.</p>
      <button class="btn soft block" id="shop" style="margin-top:10px">${icon('cart', { size: 20 })}<span>Ajouter à ma liste de courses</span></button>
      <div class="card mynote" id="notebox">
        <div class="row"><b class="grow">📝 Ma note</b><span class="small muted" id="notest">visible seulement par toi</span></div>
        <textarea class="in" id="note" maxlength="1000" placeholder="Ex. : un peu moins de sucre, 10 min de cuisson avec mon four…" ${myNote ? '' : 'hidden'}>${esc(myNote)}</textarea>
        ${myNote ? '' : '<button class="btn ghost sm" id="addnote">＋ Ajouter une note personnelle</button>'}
      </div>
      ${nSp ? `<div class="sponsor-box" style="margin-top:10px"><b>${nSp} ingrédient${nSp > 1 ? 's' : ''} sponsorisé${nSp > 1 ? 's' : ''}</b> par des marques partenaires. Touche le badge pour en savoir plus.
        <div class="small muted" style="margin-top:4px">Ces partenariats aident ${esc(c ? c.name.split(' ')[0] : 'le créateur')} à vivre de ses recettes. Tu peux utiliser n'importe quelle marque : les quantités ne changent pas.</div></div>` : ''}

      <p class="rec-warn small">${icon('info', { size: 16 })}<span>Recette partagée par un membre de la communauté. En cas d’allergie, vérifie toujours les étiquettes, et respecte les règles d’hygiène et de cuisson.</span></p>
      <div class="section"><h2>Étapes</h2><span class="small muted" id="sprog"></span></div>
      ${hint('steps', 'Touche le rond d’une étape quand elle est faite : tu reprendras au bon endroit, même plus tard.')}
      <div class="progress" aria-hidden="true"><span id="sbar"></span></div>
      <ol class="steps" id="steps">
        ${r.steps.map((s, i) => `<li><div class="step" data-sidx="${i}">
          ${s.photo ? `<img src="${S.src(s.photo)}" alt="Résultat de l'étape ${i + 1}" loading="lazy" decoding="async">` : ''}
          <div class="txt">
            <button class="num" data-sdone="${i}" aria-label="Étape ${i + 1} faite">${i + 1}</button>
            <div class="grow">
              ${s.title ? `<div class="stitle">${esc(s.title)}</div>` : ''}
              <div>${esc(s.text)}</div>
              ${stepMinutes(s) ? `<span class="dur">⏱ ${fmtTime(stepMinutes(s))}</span>` : ''}
            </div>
          </div>
        </div></li>`).join('')}
      </ol>
      <button class="btn ghost sm" id="sreset" hidden>↺ Recommencer les étapes</button>
      ${c ? `<div class="section"><h2>La recette de</h2></div>
      <div class="card rauthor">
        <div class="byline">
          <a href="#/c/${c.id}"><img src="${c.avatar}" alt=""></a>
          <a class="grow" href="#/c/${c.id}"><b>${esc(c.name)}</b><div class="small muted">${esc(c.handle)} · publiée le ${new Date(r.created).toLocaleDateString(loc())}</div></a>
          ${!S.isMine(r) ? followBtn(c.id) : ''}
        </div>
        ${socialBar(r)}
      </div>` : socialBar(r)}
      <div class="card center" style="margin-top:6px">
        <div class="end-ic">${icon('chef', { size: 30 })}</div>
        <b>Bon appétit !</b>
        <p class="small muted" style="margin:6px 0 12px">Tu as aimé ? Garde-la dans tes favoris pour la retrouver à coup sûr.</p>
        ${!S.isMine(r) ? `<button class="btn block cooked-btn ${S.hasCooked(r.id) ? 'done' : ''}" id="cooked" style="margin-bottom:8px">${S.hasCooked(r.id) ? `${icon('check', { size: 20 })}<span>Tu l’as cuisinée</span>` : `${icon('camera', { size: 20 })}<span>J’ai cuisiné cette recette !</span>`}</button>` : ''}
        <button class="btn block" id="fav2">${heartIcon(S.isFav(r.id))}<span>${S.isFav(r.id) ? 'Dans tes favoris' : 'Ajouter à mes favoris'}</span></button>
        ${S.isMine(r) ? `<div class="two" style="margin-top:8px"><a class="btn ghost" href="#/modifier/${r.id}">${icon('edit', { size: 20 })}<span>Modifier</span></a><button class="btn ghost" id="del">${icon('trash', { size: 20 })}<span>Supprimer</span></button></div>` : `<div class="center" style="margin-top:10px"><button class="linkbtn small muted" id="rrep">${icon('info', { size: 14 })} Signaler cette recette</button></div>`}
      </div>
      ${cookedSection(r)}
      <div id="avis"></div>
      <div class="cookbar"><button class="btn block" id="cook"></button></div>`
      : `
      <div class="section"><h2>Ingrédients et étapes</h2></div>
      <div class="blurred card" aria-hidden="true">
        <ul class="ings">${r.ingredients.slice(0, 3).map((i) => `<li><span class="q">${esc(formatQty(i.qty, i.unit))}</span><span>${esc(i.name)}</span></li>`).join('')}</ul>
      </div>
      <div class="paywall" style="margin-top:-40px;position:relative">
        <div style="font-size:2rem">★</div>
        <h3>Recette réservée aux fans de ${esc(c.name)}</h3>
        <p class="small muted">${r.ingredients.length} ingrédients · ${r.steps.length} étapes</p>
        <a class="btn block" href="#/soutenir/${c.id}">Devenir fan dès ${euro(c.support.plans.day)} / jour</a>
        <button class="btn ghost block" style="margin-top:8px" id="unlock">${TOKENS.icon} Débloquer cette recette pour ${tok(TOKENS.unlockCost)}</button>
      </div>`}
    </div>`;

  const favBtns = () => {
    const on = S.isFav(r.id);
    $('#fav', v).innerHTML = heartIcon(on);
    const f2 = $('#fav2', v);
    if (f2) f2.innerHTML = `${heartIcon(on)}<span>${on ? 'Dans tes favoris' : 'Ajouter à mes favoris'}</span>`;
  };
  const toggle = () => {
    toast(S.toggleFav(r.id) ? 'Ajoutée à tes favoris' : 'Retirée de tes favoris');
    favBtns();
  };
  $('#fav', v).onclick = toggle;
  bindFollow(v);
  bindSocialBar(v, r, () => favBtns());
  const heroImg = $('.rhero img', v);
  if (heroImg) bindDoubleTap(heroImg.parentElement, r.id, { onLike: () => { favBtns(); const lb = $('[data-sb="like"]', v); if (lb) { lb.classList.add('on'); lb.innerHTML = `${heartIcon(true, 22)}<span>${fmtCount(r.likes + 1)}</span>`; } } });
  // Vidéo : reprend là où on l'a laissée dans le fil ; toucher = pause / reprise ; bouton du son
  // Vidéo du créateur : la fiche montre la photo ; « Voir la vidéo » bascule sur la vidéo (lecteur complet, avec le son), « Voir la photo » revient
  if (r.video) {
    const hero = $('.rhero', v);
    const tg = $('#vtoggle', v);
    const showVideo = (at = 0, fromFeed = false) => {
      hero.classList.add('vid');
      $('img', hero)?.remove();
      hero.insertAdjacentHTML('afterbegin', `<video src="${S.src(r.video)}" poster="${S.src(r.photo)}" playsinline controls preload="auto" aria-label="Vidéo : ${esc(r.title)}"></video>`);
      const vid = $('video', hero);
      if (fromFeed) vid.muted = true; // venu du fil : on continue sans couper, le son se remet avec le lecteur
      if (at) vid.addEventListener('loadedmetadata', () => { vid.currentTime = Math.min(at, vid.duration || at); }, { once: true });
      vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); }); // si le téléphone refuse le son d'office, on lance sans le son
      tg.innerHTML = `${icon('camera', { size: 18 })}<span>${t('Voir la photo')}</span>`;
    };
    const showPhoto = () => {
      hero.classList.remove('vid');
      $('video', hero)?.remove();
      hero.insertAdjacentHTML('afterbegin', `<img src="${S.src(r.photo)}" alt="${esc(r.title)}">`);
      tg.innerHTML = `${icon('play', { size: 18 })}<span>${t('Voir la vidéo')}</span>`;
    };
    tg.onclick = () => ($('video', hero) ? showPhoto() : showVideo());
    if (params.t != null && params.t !== '') showVideo(Number(params.t) || 0, true); // on vient du fil : la vidéo continue
  }
  // Venu du 💬 du fil : on descend aux avis
  if (params.avis) setTimeout(() => { const el = $('#avis', v); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - ($('.rhero.vid', v)?.offsetHeight || 0) - 12); }, 150);
  v.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t) tipSheet(t.dataset.tip);
  });
  if (!readable) {
    $('#unlock', v).onclick = () => unlockSheet(r, () => route());
    return;
  }
  $('#fav2', v).onclick = toggle;
  const redraw = () => {
    $('#serv', v).textContent = `${servings} pers.`;
    $('#ings', v).innerHTML = ingHTML();
  };
  $('#minus', v).onclick = () => { if (servings > 1) { servings--; redraw(); } };
  $('#plus', v).onclick = () => { if (servings < 24) { servings++; redraw(); } };
  $('#ings', v).onclick = (e) => {
    const bb = e.target.closest('[data-brand]');
    if (bb) {
      const i = +bb.dataset.brand;
      const s = S.sponsorFor(r, i);
      modal(`<div class="row"><div class="brand-dot" style="background:${s.color}">${esc(s.brand[0])}</div>
          <div class="grow"><h2>${esc(s.brand)}</h2><div class="small muted">${esc(s.product)} · ${esc(s.tagline)}</div></div></div>
        <p>${esc(s.note || '')}</p>
        <p class="small muted">Marque partenaire pour « ${esc(r.ingredients[i].name)} ». Contenu sponsorisé : la marque paie pour être présentée ici. La recette et les quantités restent celles du créateur.</p>
        <button class="btn block" data-close>Fermer</button>`);
      return;
    }
    // Petit panier à côté d'un ingrédient : « je n'en ai pas » → dans la liste de courses ouverte
    const add = e.target.closest('[data-addi]');
    if (add) {
      const i = +add.dataset.addi;
      const on = S.toggleIngredientShop(r, i, servings);
      const c = S.curShopList();
      toast(`« ${r.ingredients[i].name} » ${t(on ? 'ajouté à' : 'retiré de')} « ${c.name || t('ta liste de courses')} »`);
      $('#ings', v).innerHTML = ingHTML();
      return;
    }
    const li = e.target.closest('[data-ing]');
    if (!li) return;
    const i = +li.dataset.ing;
    done.has(i) ? done.delete(i) : done.add(i);
    li.classList.toggle('done');
  };
  $('#shop', v).onclick = () => recipeShopSheet(r, servings, () => { $('#ings', v).innerHTML = ingHTML(); });
  // Étapes faites : gardées sur l'appareil, on reprend là où on s'était arrêté
  const total = r.steps.reduce((t, s) => t + stepMinutes(s), 0);
  const nextStep = () => { const done = new Set(S.stepsDone(r.id)); return r.steps.findIndex((_, i) => !done.has(i)); };
  const drawSteps = () => {
    const done = new Set(S.stepsDone(r.id).filter((i) => i < r.steps.length));
    $$('[data-sidx]', v).forEach((el) => {
      const on = done.has(+el.dataset.sidx);
      el.classList.toggle('done', on);
      const b = $('.num', el);
      b.textContent = on ? '✓' : +el.dataset.sidx + 1;
      b.setAttribute('aria-pressed', on);
    });
    const n = done.size;
    $('#sprog', v).textContent = n ? `${n} / ${r.steps.length} faites` : `${r.steps.length} étapes${total ? ' · ' + fmtTime(total) : ''}`;
    $('#sbar', v).style.width = (n / r.steps.length) * 100 + '%';
    $('#sreset', v).hidden = !n;
    const next = nextStep();
    $('#cook', v).innerHTML = `${icon(next < 0 && n ? 'check' : 'chef', { size: 22 })}<span>${!n ? 'Commencer à cuisiner' : next < 0 ? 'Recette terminée · Revoir' : `Reprendre à l'étape ${next + 1}`}</span>`;
  };
  drawSteps();
  $('#steps', v).onclick = (e) => {
    const b = e.target.closest('[data-sdone]');
    if (!b) return;
    const i = +b.dataset.sdone;
    const on = !S.stepsDone(r.id).includes(i);
    const n = S.setStepDone(r.id, i, on);
    drawSteps();
    if (on && n === r.steps.length) toast('🎉 Toutes les étapes sont faites. Bon appétit !');
  };
  $('#sreset', v).onclick = () => { S.resetSteps(r.id); drawSteps(); };
  $('#cook', v).onclick = () => {
    const next = nextStep();
    cookMode(r, servings, next <= 0 ? 0 : next + 1, drawSteps);
  };
  // Venu de la liste de courses (« Faire la recette ») : le mode cuisine s'ouvre tout de suite
  if (params.cook) requestAnimationFrame(() => $('#cook', v)?.click());
  bindHints(v);
  // Note personnelle : enregistrée toute seule pendant qu'on écrit
  const noteEl = $('#note', v);
  let noteTimer;
  const addNote = $('#addnote', v);
  if (addNote) addNote.onclick = () => { noteEl.hidden = false; addNote.remove(); noteEl.focus(); };
  noteEl.addEventListener('input', () => {
    clearTimeout(noteTimer);
    $('#notest', v).textContent = '…';
    noteTimer = setTimeout(() => { $('#notest', v).textContent = S.setNote(r.id, noteEl.value) ? 'Enregistrée ✓' : "Mémoire de l'appareil pleine"; }, 500);
  });
  v.addEventListener('click', (e) => {
    if (!e.target.closest('[data-dietinfo]')) return;
    modal(`<h2>Régimes</h2>
      <div class="chips wrap" style="margin:10px 0">${dietsOf(r).map((id) => `<span class="chip">${DIET_BY_ID[id].icon} ${DIET_BY_ID[id].label}</span>`).join('')}</div>
      <p class="muted">Calculé d’après les ingrédients. En cas d’allergie, vérifie toujours les étiquettes.</p>
      <button class="btn block" data-close>J'ai compris</button>`);
  });
  v.addEventListener('click', (e) => { const s = e.target.closest('[data-scroll]'); if (s) $('#' + s.dataset.scroll, v).scrollIntoView({ behavior: 'smooth' }); });
  reviewsBlock($('#avis', v), r, () => {
    const rt = S.rating(r.id);
    const el = $('[data-scroll]', v);
    if (rt && el) el.innerHTML = `<b>⭐ ${rt.avg.toFixed(1).replace('.', ',')}</b>${rt.n} avis`;
  });
  $('#rrep', v)?.addEventListener('click', () => import('./help.js').then((m) => m.reportSheet(null, `Recette « ${r.title} »`)));
  $('#cooked', v)?.addEventListener('click', () => (S.hasCooked(r.id) ? cookedUndo(r) : cookedSheet(r)));
  const del = $('#del', v);
  if (del) del.onclick = () => {
    modal(`<h2>Supprimer « ${esc(r.title)} » ?</h2><p class="muted">Elle disparaîtra de la plateforme. Cette action est définitive.</p>
      <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="ok" style="background:var(--bad)">Supprimer</button></div>`);
    $('#ok').onclick = () => { S.deleteMine(r.id); closeModal(); toast('Recette supprimée'); go('#/moi'); };
  };
}

// ---------------------------------------------------------------------------
function creatorView(v, id) {
  const c = S.creator(id);
  if (!c) { v.innerHTML = `${back()}<div class="empty"><p>Créateur introuvable.</p></div>`; return; }
  const all = S.recipesBy(id);
  const mine = id === S.meId();
  const blockedC = S.isBlocked(id);
  const hidden = !mine && !S.canSeeCreator(id);
  const list = hidden ? [] : all;
  const likes = all.reduce((n, r) => n + r.likes, 0);
  let tab = creatorTab.id === id ? creatorTab.tab : (list.some(isDish) && !list.some((r) => !isDish(r)) ? 'dishes' : 'recipes'); // un resto sans recette s'ouvre sur ses plats
  v.innerHTML = `
    <div class="cbanner" style="background:linear-gradient(135deg, ${c.color}, ${c.color}99)"></div>
    <div style="position:absolute;top:12px;left:max(12px, calc(50% - 368px))">${back()}</div>
    <div class="chead">
      <img src="${c.avatar}" alt="">
      <h1>${esc(c.name)}</h1>
      <div class="muted small">${esc(c.handle)}${c.city && !S.privacyOf(c.id).hideCity ? ' · ' + esc(c.city) : ''}</div>
      ${S.eateryOf(c) ? `<span class="badge resto-b eat-${S.eateryOf(c).id}" style="margin-top:6px">${S.eateryOf(c).icon} ${S.eateryOf(c).label}</span>` : ''}
      <p style="margin:10px auto;max-width:480px">${esc(c.bio || '')}</p>
      <div class="stats"><div><b>${all.length}</b>recettes</div><div><b>${fmtCount(likes)}</b>favoris</div>${S.canSeeFollows(id) ? `<div><b>${fmtCount((c.fans || 0) + S.followers(id))}</b>followers</div><div><b>${S.followingOf(id).length}</b>suivis</div>` : ''}</div>
      ${mine
        ? '<a class="btn soft" href="#/moi">Modifier mon profil</a>'
        : blockedC
          ? '<button class="btn ghost" data-block>Débloquer</button>'
          : `<div class="c-acts">${followBtn(c.id, true)}
            <button class="btn soft" data-tip="${c.id}">${icon('coin', { size: 18 })}<span>Soutenir</span></button>
            <a class="btn ghost" href="#/messages/${c.id}">${icon('comment', { size: 18 })}<span>Message</span></a></div>`}
    </div>
    ${S.eateryOf(c) && (c.address || c.hours) ? `<div style="margin-top:14px">${restoCard(c)}</div>` : ''}
    ${!blockedC && !hidden ? profileTabs(c, list, tab) : ''}
    ${blockedC ? `<div class="empty"><div class="big">${icon('block', { size: 38 })}</div><p>Tu as bloqué ce compte : ses recettes n’apparaissent plus pour toi.</p></div>`
      : hidden ? `<div class="empty"><div class="big">${icon('lock', { size: 38 })}</div><p>Ce compte est privé.<br>Suis-le pour voir ses recettes.</p></div>`
      : tabList(c, list, tab)}
    ${!mine && !blockedC ? `<div class="c-safety"><button class="linkbtn small muted" data-restrict>${S.isRestricted(id) ? 'Ne plus restreindre' : 'Restreindre'}</button><span class="muted">·</span><button class="linkbtn small muted" data-report>Signaler</button><span class="muted">·</span><button class="linkbtn small muted" data-block>Bloquer</button></div>` : ''}`;
  bindFavs(v);
  bindFollow(v);
  v.addEventListener('click', (e) => {
    const pt = e.target.closest('[data-ptab]');
    if (pt) { tab = pt.dataset.ptab; const y = scrollY; creatorTab = { id, tab }; route(); window.scrollTo(0, y); return; }
    const t = e.target.closest('[data-tip]');
    if (t) tipSheet(t.dataset.tip);
    if (e.target.closest('[data-report]')) { import('./help.js').then((m) => m.reportSheet(null, `Compte ${c.name} (${c.handle || id})`)); return; }
    if (e.target.closest('[data-restrict]')) {
      if (S.isRestricted(id)) { S.toggleRestrict(id); toast(t('Ce compte n’est plus restreint')); route(); return; }
      modal(`<h2>${t('Restreindre ce compte ?')}</h2><p class="muted">${t('La personne ne sera pas prévenue. Ses commentaires sous tes recettes ne seront visibles que par elle, et ses messages arriveront dans « Demandes », sans pastille.')}</p>
        <div class="two"><button class="btn ghost" data-close>${t('Annuler')}</button><button class="btn" id="ok">${t('Restreindre')}</button></div>`);
      $('#ok').onclick = () => { S.toggleRestrict(id); closeModal(); toast(t('Compte restreint')); route(); };
      return;
    }
    if (!e.target.closest('[data-block]')) return;
    if (blockedC) { S.toggleBlock(id); toast('Compte débloqué'); route(); return; }
    modal(`<h2>Bloquer ${esc(c.name)} ?</h2><p class="muted">Tu ne verras plus ses recettes et tu ne le suivras plus. Tu peux le débloquer dans Paramètres.</p>
      <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">Bloquer</button></div>`);
    $('#ok').onclick = () => { S.toggleBlock(id); closeModal(); toast('Compte bloqué'); route(); };
  });
}

// Onglets du profil public : Recettes, Plats (restos), Favoris (si publics)
let creatorTab = { id: null, tab: 'recipes' };
function profileTabs(c, list, tab) {
  const recipes = list.filter((r) => !isDish(r));
  const dishes = list.filter(isDish);
  const favs = publicFavs(c.id);
  const tabs = [['recipes', 'Recettes', recipes.length]];
  if (dishes.length || S.eateryOf(c)) tabs.push(['dishes', 'Plats', dishes.length]);
  if (favs) tabs.push(['favs', 'Favoris', favs.length]);
  const ck = publicCooked(c.id);
  if (ck && ck.length) tabs.push(['cooked', 'Cuisinées', ck.length]);
  return `<div class="ptabs" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" class="${tab === k ? 'on' : ''}" data-ptab="${k}" aria-selected="${tab === k}">${l} <span>${n}</span></button>`).join('')}</div>`;
}
/** Favoris publics d'un compte de l'appareil (null s'il les cache ou si ce n'est pas un compte). */
function publicFavs(cid) {
  if (!S.privacyOf(cid).publicFavs || cid.startsWith('c-')) return null;
  return S.favoritesOf(cid);
}
/** Recettes cuisinées visibles sur un profil (null si la personne les cache). */
function publicCooked(cid) {
  if (S.privacyOf(cid).showCooked === false || cid.startsWith('c-')) return null;
  return S.cookedLog(cid).map((x) => S.recipe(x.rid)).filter(Boolean);
}
function tabList(c, list, tab) {
  const items = tab === 'dishes' ? list.filter(isDish) : tab === 'favs' ? (publicFavs(c.id) || []) : tab === 'cooked' ? (publicCooked(c.id) || []) : list.filter((r) => !isDish(r));
  if (!items.length) return `<div class="empty"><div class="big">${icon(tab === 'favs' ? 'heart' : 'plate', { size: 38 })}</div><p>${tab === 'favs' ? 'Pas encore de favori.' : tab === 'dishes' ? 'Pas encore de plat.' : 'Pas encore de recette publiée.'}</p></div>`;
  return `<div class="grid">${items.map(recipeCard).join('')}</div>`;
}

/** Bouton « Suivre » (gratuit, onglet « Suivis » du fil). */
export function followBtn(cid, big) {
  const on = S.isFollowing(cid);
  const req = !on && S.followRequested(cid);
  return `<button class="btn ${big ? '' : 'sm'} ${on || req ? 'ghost' : ''}" data-follow="${cid}">${on ? '✓ Suivi' : req ? 'Demandé' : '＋ Suivre'}</button>`;
}
export function bindFollow(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-follow]');
    if (!b) return;
    e.preventDefault();
    const was = S.followRequested(b.dataset.follow);
    const on = S.toggleFollow(b.dataset.follow);
    $$(`[data-follow="${b.dataset.follow}"]`, root).forEach((x) => {
      x.textContent = on === 'requested' ? 'Demandé' : on ? '✓ Suivi' : '＋ Suivre';
      x.classList.toggle('ghost', !!on);
    });
    toast(on === 'requested' ? 'Compte privé : demande envoyée' : was ? 'Demande annulée' : on ? 'Ses nouvelles recettes apparaîtront dans ton fil' : 'Tu ne suis plus ce créateur');
  });
}

// ---------------------------------------------------------------------------
// Favoris : une liste horizontale (le créateur devant), classée par type de nourriture.
const FAVCAT = 'doumouni.favcat';
function favRow(r) {
  const c = S.creator(r.creator);
  const meta = isDish(r)
    ? `${(S.eateryOf(c) || S.EATERIES.restaurant).icon} ${r.price != null ? money(r.price, S.currencyOf(r)) : (S.eateryOf(c) || S.EATERIES.restaurant).label}`
    : `⏱ ${fmtTime(r.time)} · ${esc(r.difficulty)}`;
  return `<div class="fav-row">
    ${c ? `<a class="fav-by" href="#/c/${esc(c.id)}" aria-label="${esc(c.name)}"><img src="${c.avatar}" alt=""></a>` : '<span class="fav-by"></span>'}
    <a class="fav-main" href="#/r/${esc(r.id)}">
      ${c ? `<span class="fav-who">${esc(c.name)}</span>` : ''}
      <b>${esc(r.title)}</b>
      <span class="small muted">${meta}</span>
    </a>
    <a class="fav-ph" href="#/r/${esc(r.id)}"><img src="${S.src(r.photo)}" alt="" loading="lazy" decoding="async"></a>
    <button class="fav-x" data-fav="${esc(r.id)}" aria-label="Retirer des favoris">${heartIcon(true, 18)}</button>
  </div>`;
}
function favsView(v) {
  let cat = '';
  try { cat = sessionStorage.getItem(FAVCAT) || ''; } catch { /* */ }
  const draw = () => {
    const list = S.favorites();
    const cats = CATEGORIES.filter((k) => list.some((r) => r.category === k));
    if (cat && !cats.includes(cat)) cat = '';
    const shown = cat ? list.filter((r) => r.category === cat) : list;
    const nShop = S.shopping().filter((x) => !x.done).length;
    v.innerHTML = `<div class="top"><h1>Mes favoris</h1><a class="btn sm soft" href="#/courses">${icon('cart', { size: 18 })}<span>Courses${nShop ? ` (${nShop})` : ''}</span></a></div>
      ${list.length ? `
        <div class="chips fav-cats" role="tablist" aria-label="Type de nourriture">
          <button class="chip ${cat ? '' : 'on'}" data-fcat="">Tout <span class="n">${list.length}</span></button>
          ${cats.map((k) => `<button class="chip ${cat === k ? 'on' : ''}" data-fcat="${esc(k)}">${esc(k)} <span class="n">${list.filter((r) => r.category === k).length}</span></button>`).join('')}
        </div>
        ${cat
          ? `<div class="fav-list">${shown.map(favRow).join('')}</div>`
          : cats.map((k) => {
              const group = list.filter((r) => r.category === k);
              return `<div class="section"><h2>${esc(k)}</h2><span class="small muted">${group.length} favori${group.length > 1 ? 's' : ''}</span></div>
                <div class="fav-list">${group.map(favRow).join('')}</div>`;
            }).join('')}`
      : `<div class="empty"><div class="big">${icon('heart', { size: 38 })}</div><p>Aucun favori pour l'instant.<br>Touche le cœur d'une recette pour la retrouver ici, même des mois plus tard.</p><a class="btn" href="#/">Découvrir des recettes</a></div>`}`;
  };
  v.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fcat]');
    if (!b) return;
    cat = b.dataset.fcat;
    try { sessionStorage.setItem(FAVCAT, cat); } catch { /* */ }
    draw();
  });
  draw();
  bindFavs(v, () => setTimeout(draw, 250));
}

export function rerender() { route(); }

ready.catch((e) => console.error(e)).then(() => { started = true; route(); onboarding(); window.__doumouniOk = true; });
// Portrait : bloqué quand le téléphone le permet (Android, appli installée) ; sinon, en paysage, l'appli s'affiche en colonne au centre
try { screen.orientation?.lock?.('portrait').catch(() => {}); } catch { /* pas possible ici */ }
// Mise à jour : quand une nouvelle version existe sur l'ordinateur (serveur local), un bandeau propose de recharger.
// Vérifié toutes les 30 s et à chaque retour dans l'appli (utile sur iPhone : l'icône d'écran d'accueil n'a pas de bouton « actualiser »).
let myVersion = null;
async function checkVersion() {
  try {
    const r = await fetch('__version', { cache: 'no-store' });
    if (!r.ok) return; // pas de serveur local (version en ligne) : rien à faire
    const { v } = await r.json();
    if (myVersion == null) myVersion = v;
    else if (v !== myVersion && !document.getElementById('upd')) {
      document.body.insertAdjacentHTML('beforeend', '<div id="upd" class="upd" role="status"><span class="grow">Nouvelle version de Doumouni</span><button class="btn sm" id="updgo">Mettre à jour</button></div>');
      document.getElementById('updgo').onclick = () => location.reload();
    }
  } catch { /* hors ligne : on réessaiera */ }
}
checkVersion();
setInterval(checkVersion, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
// Prépare les écrans chargés à la demande quand le téléphone ne fait rien
(window.requestIdleCallback || ((fn) => setTimeout(fn, 2500)))(() => Object.values(LAZY).forEach((load) => load().catch(() => {})));

// Application installable sur le téléphone (et utilisable hors ligne).
// Hors ligne (version en ligne seulement) : sur l'ordinateur de développement, pas de cache, pour voir tout de suite les changements.
const DEV = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
if ('serviceWorker' in navigator) {
  if (DEV) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
  else navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ---- Temps passé aujourd'hui (affiché dans Paramètres → Préférences, simple information) ----
const SCREEN_KEY = 'doumouni.screen';
export function screenToday() {
  const day = new Date().toDateString();
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SCREEN_KEY) || '{}'); } catch { /* */ }
  return s.day === day ? s : { day, min: 0 };
}
setInterval(() => {
  if (document.hidden) return;
  const s = screenToday();
  s.min += 1;
  try { localStorage.setItem(SCREEN_KEY, JSON.stringify({ day: s.day, min: s.min })); } catch { /* */ }
}, 60000);

// ---- Code de verrouillage : demandé à l'ouverture et après 1 minute en arrière-plan ----
let hiddenAt = 0;
function lockScreen() {
  const st = settings();
  if (!st.pin || document.getElementById('lock')) return;
  let code = '';
  const el = document.createElement('div');
  el.id = 'lock';
  el.className = 'lock';
  const dots = () => '<div class="lock-dots">' + [0, 1, 2, 3].map((i) => `<span class="${i < code.length ? 'on' : ''}"></span>`).join('') + '</div>';
  const draw = (err = '') => {
    el.innerHTML = `<div class="lock-box"><span class="logo">${icon('chef', { size: 26 })}</span><b>${t('Entre ton code')}</b>${dots()}<p class="lock-err">${err}</p>
      <div class="lock-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => (k === '' ? '<span></span>' : `<button type="button" data-k="${k}">${k}</button>`)).join('')}</div>
      <button type="button" class="linkbtn small" data-forgot>${t('Code oublié ?')}</button></div>`;
  };
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.forgot !== undefined) {
      if (!S.account()) { draw(t('Sans compte, efface les données du site dans ton navigateur pour retirer le code.')); return; }
      const pw = prompt(t('Mot de passe de ton compte :'));
      if (pw && await S.verifyPassword(pw)) { const { setSetting } = await import('./settings.js'); setSetting('pin', ''); el.remove(); toast(t('Code retiré')); }
      else if (pw) draw(t('Mot de passe incorrect.'));
      return;
    }
    const k = b.dataset.k;
    if (k === '⌫') code = code.slice(0, -1); else if (code.length < 4) code += k;
    if (code.length === 4) {
      if (S.tryWait('pin')) { code = ''; draw(t('Trop d’essais. Réessaie dans') + ' ' + S.tryWait('pin') + ' s.'); return; }
      const { pinHash } = await import('./settingsView.js');
      if (pinHash(code) === settings().pin) { S.tryOk('pin'); el.remove(); return; }
      S.tryFail('pin');
      code = ''; draw(t('Code incorrect.')); navigator.vibrate?.(80); return;
    }
    draw();
  });
  draw();
  document.body.append(el);
}
lockScreen();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 60000) lockScreen();
});
if (settings().histAuto) { try { S.pruneHistory(30); } catch { /* */ } }

// ---- « Ils l'ont cuisinée » : les réalisations des membres sous la recette ----
function cookedSection(r) {
  const list = S.cookedOf(r.id);
  if (!list.length) return '';
  const me = S.account()?.id;
  return `<div class="section"><h2>Ils l’ont cuisinée</h2><span class="small muted">${list.length}</span></div>
    <div class="hscroll ck-list">${list.slice(0, 20).map((c) => `<div class="ck-item">
      ${c.photo ? `<img src="${S.src(c.photo)}" alt="" loading="lazy" decoding="async">` : `<div class="ck-noph">${icon('chef', { size: 28 })}</div>`}
      <div class="ck-body"><b data-notr>${esc(c.name)}</b>${c.text ? `<span class="small" data-notr>${esc(c.text)}</span>` : ''}
        ${c.by !== me ? `<button class="linkbtn small muted" data-ckrep="${esc(c.id)}">${t('Signaler')}</button>` : ''}</div>
    </div>`).join('')}</div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ckrep]');
  if (!b) return;
  const id = b.dataset.ckrep;
  const rid = (location.hash.match(/#\/r\/([^?]+)/) || [])[1];
  const c = rid && S.cookedOf(rid).find((x) => x.id === id);
  import('./help.js').then((m) => m.reportSheet(null, `Photo « J’ai cuisiné » de ${c?.name || '?'} : ${(c?.text || '').slice(0, 100)}`));
});
function cookedSheet(r) {
  if (!S.loggedIn()) { go('#/compte?next=' + encodeURIComponent('#/r/' + r.id)); return; }
  let photo = '';
  const m = modal(`<h2>${t('J’ai cuisiné cette recette !')}</h2>
    <p class="small muted">${t('Montre ton plat : ta photo et ton petit mot seront visibles par tout le monde sous la recette.')}</p>
    <label class="ck-pick" id="ckpick"><input type="file" accept="image/*" capture="environment" hidden><span id="ckprev">${icon('camera', { size: 26 })}<b>${t('Ajouter une photo (facultatif)')}</b></span></label>
    <form id="ckf" class="stack" style="margin-top:10px"><input class="in" name="t" maxlength="200" placeholder="${t('Un petit mot : c’était délicieux !')}">
      <div class="errmsg" id="ckerr" role="alert"></div>
      <button class="btn block">${t('Partager ma réussite')}</button></form>`);
  $('#ckpick input', m).onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const { readPhoto } = await import('./publish.js');
      photo = await readPhoto(f);
      $('#ckprev', m).innerHTML = `<img src="${S.src(photo)}" alt="">`;
    } catch (err) { $('#ckerr', m).textContent = t(err.message); }
  };
  $('#ckf', m).onsubmit = (e) => {
    e.preventDefault();
    const txt = e.target.t.value;
    const bad = txt && S.unsafeText(txt);
    if (bad) { $('#ckerr', m).textContent = t(bad); return; }
    if (!S.addCooked(r.id, photo, txt)) return;
    closeModal();
    toast(t('Bravo ! Ta réussite est partagée 🎉'));
    route();
  };
}
function cookedUndo(r) {
  modal(`<h2>${t('Retirer ta réussite ?')}</h2><p class="muted">${t('Ta photo et ton mot disparaîtront de la recette et de ton carnet.')}</p>
    <div class="two"><button class="btn ghost" data-close>${t('Annuler')}</button><button class="btn danger" id="ok">${t('Retirer')}</button></div>`);
  $('#ok').onclick = () => { S.removeCooked(r.id); closeModal(); route(); };
}

// ---- Hors connexion : seulement les 20 dernières recettes enregistrées et la liste de courses ----
const OFFLINE_MAX = 20;
const offlineRecipes = () => S.get().favorites.slice(-OFFLINE_MAX).reverse().map(S.recipe).filter(Boolean);
function offlineOk(path, id) {
  if (/^\/(favoris|moi|courses|parametres|aide|conditions|confidentialite|regles|apropos)/.test(path)) return true;
  if (path.startsWith('/r/')) return offlineRecipes().some((r) => r.id === id);
  return false;
}
function offlineView(v) {
  const saved = offlineRecipes();
  v.innerHTML = `<div class="empty off-view"><div class="big">${icon('globe', { size: 40 })}</div>
    <h2>${t('Pas de connexion')}</h2>
    <p>${t('Sans internet, tu gardes ta liste de courses et tes dernières recettes enregistrées.')}</p>
    <div class="two" style="margin-top:12px"><a class="btn" href="#/moi?tab=courses">${icon('cart', { size: 18 })}<span>${t('Ma liste de courses')}</span></a><a class="btn ghost" href="#/favoris">${icon('heart', { size: 18 })}<span>${t('Mes recettes')}</span></a></div></div>
    ${saved.length ? `<div class="section"><h2>${t('Disponibles hors connexion')}</h2><span class="small muted">${saved.length}</span></div><div class="grid">${saved.map(recipeCard).join('')}</div>` : `<p class="small muted center">${t('Touche le cœur d’une recette quand tu es connecté pour l’avoir ici.')}</p>`}`;
  bindFavs(v);
}
function offlineBar() {
  let bar = document.getElementById('offbar');
  if (navigator.onLine) { bar?.remove(); return; }
  if (bar) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="offbar" class="offbar" role="status">${icon('globe', { size: 16 })}<span>${t('Hors connexion : liste de courses et recettes enregistrées disponibles')}</span></div>`);
}
addEventListener('offline', () => { offlineBar(); route(); });
addEventListener('online', () => { offlineBar(); toast(t('De nouveau connecté')); route(); });
offlineBar();
