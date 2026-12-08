// Comptes : créer un compte, se connecter, profil de créateur, écran « Moi ».
import { loc, lang, setLang, t } from './i18n.js';
import * as S from './store.js';
import { esc, $, toast, modal, closeModal, euro, recipeCard, bindFavs, CURRENCIES, detectCurrency } from './ui.js';
import { icon } from './icons.js';
import { go, rerender } from './app.js';
import { avatar } from './illus.js';
import { TOKENS, tok } from './tokens.js';
import { bellCount, msgCount, conversationsHTML } from './inbox.js';
import { shoppingPanel } from './shopping.js';
import { VERSION } from './settings.js';

const NOTICE = '<p class="small muted center" style="margin:10px 0 0">Version de test : ton compte est enregistré sur cet appareil. Ton mot de passe n’est jamais gardé en clair.</p>';

/** Écran « Se connecter / Créer un compte ». params.next = adresse où revenir après. */
export function authView(v, _, params) {
  if (S.loggedIn()) { go(params.next ? decodeURIComponent(params.next) : '#/moi'); return; }
  let mode = params.mode === 'login' ? 'login' : 'signup';
  const draw = () => {
    v.innerHTML = `
      <div class="center" style="margin:18px 0 18px">
        <div style="font-size:3rem">🍲</div>
        <h1>${mode === 'signup' ? 'Crée ton compte Doumouni' : 'Content de te revoir'}</h1>
        <p class="muted" style="margin:6px 0 0">${mode === 'signup' ? `Garde tes recettes préférées, suis tes créateurs, publie les tiens. <b>${tok(TOKENS.welcomeBonus)} offerts</b> à l'inscription.` : 'Connecte-toi pour retrouver tes favoris, ton fil et tes jetons.'}</p>
      </div>
      <div class="chips" style="justify-content:center;margin-bottom:12px">
        <button class="chip ${mode === 'signup' ? 'on' : ''}" data-mode="signup">Créer un compte</button>
        <button class="chip ${mode === 'login' ? 'on' : ''}" data-mode="login">Se connecter</button>
      </div>
      <form class="card stack" id="af" novalidate>
        ${mode === 'signup' ? '<div class="field"><label for="a-name">Prénom ou pseudo</label><input class="in" id="a-name" name="name" autocomplete="name" maxlength="40" required></div>' : ''}
        <div class="field"><label for="a-mail">Adresse e-mail</label><input class="in" id="a-mail" name="email" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="field"><label for="a-pw">Mot de passe</label>
          <div style="position:relative"><input class="in" id="a-pw" name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="8" required style="padding-right:80px">
          <button type="button" id="eye" class="btn ghost sm" style="position:absolute;right:4px;top:4px;border:0">Afficher</button></div>
          ${mode === 'signup' ? '<span class="hint">8 caractères au moins.</span>' : ''}</div>
        ${mode === 'signup' ? `<div class="field"><label>Ton âge</label><div class="seg age-seg"><label><input type="radio" name="agegroup" value="13+"><span>13 ans ou plus</span></label><label><input type="radio" name="agegroup" value="u13"><span>Moins de 13 ans</span></label></div></div>
        <div class="card pc-box" id="pcbox" hidden>
          <b>Pour le parent ou tuteur</b>
          <p class="small muted" style="margin:4px 0 8px">Le compte d’un enfant est privé. Les commentaires et les conversations sont fermés : vous pourrez les ouvrir plus tard dans Paramètres → Contrôle parental, avec votre code.</p>
          <label class="chk"><input type="checkbox" name="parent" value="1"><span>Je suis le parent ou le tuteur et je donne mon accord.</span></label>
          <div class="field" style="margin-top:8px"><label for="a-ppin">Code parental (4 chiffres)</label><input class="in pin-in" id="a-ppin" name="ppin" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="••••"></div>
        </div>
        <label class="chk"><input type="checkbox" name="terms" value="1"><span>J’ai lu et j’accepte les <a href="#/conditions">conditions d’utilisation</a>, la <a href="#/confidentialite">politique de confidentialité</a> et les <a href="#/regles">règles de la communauté</a>.</span></label>` : ''}
        <div class="errmsg" id="aerr" role="alert"></div>
        <button class="btn block" id="go">${mode === 'signup' ? 'Créer mon compte' : 'Me connecter'}</button>
      </form>
      ${NOTICE}`;
    v.querySelectorAll('input[name="agegroup"]').forEach((x) => (x.onchange = () => { const b = $('#pcbox', v); if (b) b.hidden = x.value !== 'u13' || !x.checked; }));
    $('#eye', v).onclick = () => {
      const i = $('#a-pw', v);
      i.type = i.type === 'password' ? 'text' : 'password';
      $('#eye', v).textContent = t(i.type === 'password' ? 'Afficher' : 'Cacher');
    };
    $('#af', v).onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      const btn = $('#go', v);
      btn.disabled = true;
      const res = mode === 'signup' ? await S.signUp(fd) : await S.logIn(fd);
      btn.disabled = false;
      if (res.error) { $('#aerr', v).textContent = t(res.error); return; }
      toast(mode === 'signup' ? `Bienvenue ${S.account().name} ! ${tok(TOKENS.welcomeBonus)} offerts ${TOKENS.icon}` : `Bonjour ${S.account().name} !`);
      go(params.next ? decodeURIComponent(params.next) : '#/moi');
    };
  };
  v.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (b) { mode = b.dataset.mode; draw(); }
  });
  draw();
}

/** Demande de se connecter avant une action. Renvoie true si déjà connecté. */
export function needAccount(why) {
  if (S.loggedIn()) return true;
  const next = encodeURIComponent(location.hash || '#/');
  modal(`<div class="center"><div style="font-size:2.4rem">🔐</div><h2>Un compte est nécessaire</h2>
    <p class="muted">${esc(why)}</p></div>
    <a class="btn block" href="#/compte?next=${next}">Créer un compte</a>
    <a class="btn ghost block" style="margin-top:8px" href="#/compte?mode=login&next=${next}">J'ai déjà un compte</a>`);
  return false;
}

export function meView(v, _, params = {}) {
  const a = S.account();
  let tab = ['courses', 'messages'].includes(params.tab) ? params.tab : 'profil';
  const nb = (n) => (n ? `<span class="me-n">${Math.min(n, 99)}</span>` : '');

  // En-tête + onglets Profil / Courses / Messages (la roue en haut mène aux paramètres)
  function draw() {
    const left = S.shopping().filter((x) => !x.done).length;
    v.innerHTML = `
      <div class="top"><h1 class="grow">Moi</h1><a class="iconbtn flat" href="#/parametres" aria-label="Paramètres">${icon('gear')}</a></div>
      <div class="me-tabs" role="tablist">
        <button role="tab" aria-selected="${tab === 'profil'}" class="${tab === 'profil' ? 'on' : ''}" data-tab="profil">${icon('user', { size: 18 })}<span>Profil</span></button>
        <button role="tab" aria-selected="${tab === 'courses'}" class="${tab === 'courses' ? 'on' : ''}" data-tab="courses">${icon('cart', { size: 18 })}<span>Courses</span></button>
        <button role="tab" aria-selected="${tab === 'messages'}" class="${tab === 'messages' ? 'on' : ''}" data-tab="messages">${icon('comment', { size: 18 })}<span>Messages</span>${msgCount() ? `<span class="me-tn">${msgCount()}</span>` : ''}</button>
      </div>
      <div id="mepane" role="tabpanel"></div>
      <div class="me-foot"><button class="btn ghost block" id="meinvite">${icon('share', { size: 18 })}<span>Inviter mes amis sur Doumouni</span></button><a class="small muted" href="#/apropos">À propos de Doumouni</a></div>
      <p class="center small muted me-ver">Doumouni · version ${VERSION}</p>`;
    $('#meinvite', v).onclick = () => import('./settingsView.js').then((m) => m.inviteFriends());
    const pane = $('#mepane', v);
    if (tab === 'courses') shoppingPanel(pane);
    else if (tab === 'messages') pane.innerHTML = conversationsHTML();
    else if (a && S.loggedIn()) drawMe(pane);
    else drawGuest(pane);
  }
  // Pastille « à acheter » de l'onglet Courses, mise à jour sans tout redessiner
  function refreshCount() {
    const n = S.shopping().filter((x) => !x.done).length;
    let el = $('#shopn', v);
    if (!n) { el?.remove(); return; }
    if (!el) { el = document.createElement('span'); el.className = 'me-tn'; el.id = 'shopn'; v.querySelector('[data-tab="courses"]').append(el); }
    el.textContent = n;
  }
  v.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b || b.dataset.tab === tab) return;
    tab = b.dataset.tab;
    history.replaceState(null, '', tab === 'profil' ? '#/moi' : `#/moi?tab=${tab}`);
    draw();
    window.scrollTo(0, 0);
  });

  function drawGuest(pane) {
    const favs = S.get().favorites.length;
    pane.innerHTML = `
      <div class="card me-hero center stack">
        <span class="me-hero-ic">${icon('chef', { size: 34 })}</span>
        <h2>Bienvenue sur Doumouni</h2>
        <p class="muted small">Avec un compte, tu retrouves tes favoris partout, tu suis tes créateurs dans ton fil, tu publies tes recettes et tu utilises des jetons. ${tok(TOKENS.welcomeBonus)} offerts à l'inscription.</p>
        <a class="btn block" href="#/compte">Créer un compte</a>
        <a class="btn ghost block" href="#/compte?mode=login">Se connecter</a>
        ${favs ? `<p class="small muted">Tes ${favs} favori${favs > 1 ? 's' : ''} actuel${favs > 1 ? 's' : ''} seront gardés dans ton compte.</p>` : ''}
      </div>`;
  }

  let rtab = '';
  function drawMe(pane) {
    const u = S.get();
    const me = u.profile ? S.creator(a.id) : null;
    const mine = me ? S.recipesBy(a.id) : [];
    const nFollowers = S.followers(a.id);
    const nReq = S.followRequests().length;
    const nFollows = u.follows.length;
    const nBell = bellCount();
    const draft = u.draft && (u.draft.title || u.draft.steps?.some((s) => s.text));
    const kind = me ? (me.kind === 'restaurant' ? 'Restaurant' : me.kind === 'fastfood' ? 'Fast-food' : me.kind === 'homecook' ? 'Cuisine maison' : 'Membre') : '';
    const stat = (n, label, href, badge = '') => `<a class="me-stat" href="${href}"><b>${n}</b><span>${label}</span>${badge}</a>`;
    // Raccourcis en tuiles 2 × 2 : gros, colorés, compris d'un coup d'œil
    const tile = (href, ic, label, sub, color, badge = '') => `<a class="me-q" href="${href}" style="--c:${color}"><span class="me-qi">${icon(ic, { size: 22 })}${badge}</span><b>${label}</b><span class="me-qs">${sub}</span></a>`;
    pane.innerHTML = `
      <div class="card me-hero me-hero2">
        <div class="me-cover" aria-hidden="true"></div>
        ${me ? `<button class="me-editb" id="edit" aria-label="Modifier mon profil">${icon('edit', { size: 16 })}<span>Modifier</span></button>` : ''}
        <img class="me-av" src="${me ? me.avatar : avatar(a.name, '#7a6d64')}" alt="">
        <b class="me-name">${esc(me ? me.name : a.name)}</b>
        <div class="me-sub">${me ? `<span class="me-kind">${icon(me.kind === 'restaurant' || me.kind === 'fastfood' ? 'plate' : 'chef', { size: 14 })}<span>${kind}</span></span><span data-notr>${esc(me.handle || '')}</span>` : `<span class="me-mail" data-notr>${esc(a.email)}</span>`}</div>
        ${me?.bio ? `<p class="me-bio" data-notr>${esc(me.bio)}</p>` : ''}
        <div class="me-stats">
          ${stat(mine.length, mine.length > 1 ? 'recettes' : 'recette', me ? `#/c/${a.id}` : '#/publier')}
          ${stat(nFollowers, nFollowers > 1 ? 'followers' : 'follower', '#/followers', nReq ? `<i class="me-sb">${nReq}</i>` : '')}
          ${stat(nFollows, nFollows > 1 ? 'suivis' : 'suivi', '#/suivis')}
        </div>
        ${me ? `<div class="two me-pub"><a class="btn ghost" href="#/c/${a.id}">${icon('user', { size: 18 })}<span>Ma page</span></a><button class="btn ghost" id="shareme">${icon('share', { size: 18 })}<span>Partager</span></button></div>`
          : `<div class="me-cta2"><span class="me-cta-ic">${icon('chef', { size: 22 })}</span><span class="grow"><b>Deviens créateur</b><span>Publie tes recettes sous ton nom et reçois des jetons de soutien.</span></span></div>
          <button class="btn block" id="edit">${icon('chef', { size: 20 })}<span>Créer mon profil de créateur</span></button>`}
      </div>

      ${me ? (() => {
        const st = S.creatorStats();
        const W = st.week;
        const up = (n, p) => (n > p ? '<i class="up">▲</i>' : '');
        return `<a class="card me-week" href="#/parametres/stats"><span class="small muted">Cette semaine</span>
          <div class="me-wk"><span><b>${W.followers}</b>${up(W.followers, st.prev.followers)}<small>followers</small></span><span><b>${W.comments}</b>${up(W.comments, st.prev.comments)}<small>commentaires</small></span><span><b>${W.tips}</b>${up(W.tips, st.prev.tips)}<small>jetons</small></span></div></a>`;
      })() : ''}
      <div class="me-qgrid">
        ${tile('#/jetons', 'coin', tok(S.tokens()), me ? `${S.earnings(a.id)} reçus` : 'Acheter, offrir', 'var(--gold)')}
        ${tile('#/notifs', 'bell', 'Notifications', nBell ? `${nBell} nouvelle${nBell > 1 ? 's' : ''}` : 'Rien de neuf', 'var(--accent)', nBell ? `<i class="me-sb">${nBell}</i>` : '')}
        ${tile('#/favoris', 'heart', 'Enregistrées', `${u.favorites.length} recette${u.favorites.length > 1 ? 's' : ''}`, 'var(--c-fresh)')}
        ${tile('#/parametres/stats', 'chart', 'Statistiques', 'J’aime, jetons', 'var(--c-dairy)')}
      </div>

      ${(() => {
        const favs = u.favorites.map(S.recipe).filter(Boolean);
        const cooked = S.cookedLog().map((x) => ({ r: S.recipe(x.rid), at: x.at })).filter((x) => x.r);
        const tabs = [...(me ? [['mine', 'Publiées', mine.length]] : []), ['saved', 'Enregistrées', favs.length], ['cooked', 'Cuisinées', cooked.length], ...(draft ? [['draft', 'Brouillon', 1]] : [])];
        if (!tabs.some(([id]) => id === rtab)) rtab = tabs[0][0];
        const body = rtab === 'mine'
          ? (mine.length ? `<div class="grid">${mine.map(recipeCard).join('')}</div>` : `<a class="card me-row" href="#/publier"><span class="me-si">${icon('plus', { size: 20 })}</span><span class="grow"><b>Publie ta première recette</b><span class="me-rs">Elle sera toujours rattachée à ton nom.</span></span></a>`)
          : rtab === 'cooked'
            ? (cooked.length ? `<div class="card me-list">${cooked.map(({ r, at }) => `<a class="me-row ck-row" href="#/r/${esc(r.id)}"><img src="${S.src(r.photo)}" alt="" loading="lazy"><span class="grow"><b data-notr>${esc(r.title)}</b><span class="me-rs">${new Date(at).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' })}</span></span>${icon('check', { size: 18 })}</a>`).join('')}</div>` : `<a class="card me-row" href="#/recherche"><span class="me-si">${icon('chef', { size: 20 })}</span><span class="grow"><b>Ton carnet est vide</b><span class="me-rs">Après avoir cuisiné une recette, touche « J’ai cuisiné cette recette ! ».</span></span></a>`)
          : rtab === 'saved'
            ? (favs.length ? `<div class="grid">${favs.slice(0, 12).map(recipeCard).join('')}</div>${favs.length > 12 ? '<a class="btn ghost block" href="#/favoris" style="margin-top:10px">Voir tout</a>' : ''}` : `<a class="card me-row" href="#/recherche"><span class="me-si">${icon('heart', { size: 20 })}</span><span class="grow"><b>Aucune recette enregistrée</b><span class="me-rs">Touche le cœur d’une recette pour la garder ici.</span></span></a>`)
            : `<a class="card me-row me-draft" href="#/publier"><span class="me-si">${icon('edit', { size: 20 })}</span><span class="grow"><b>Brouillon en cours</b><span class="me-rs">${esc(u.draft.title || 'Sans titre')} · touche pour continuer</span></span>${icon('next', { size: 20 })}</a>`;
        return `<div class="section"><h2>Mes recettes</h2>${me ? '<a class="me-all" href="#/publier">＋ Publier</a>' : ''}</div>
          ${me && S.eateryOf(me) ? `<a class="btn block me-adddish" href="#/publier?plat=1">${icon('plus', { size: 18 })}<span>Ajouter un plat à vendre</span></a>` : ''}
          <div class="seg sm me-rtabs" role="tablist">${tabs.map(([id, l, n]) => `<button type="button" role="tab" aria-selected="${id === rtab}" class="${id === rtab ? 'on' : ''}" data-rtab="${id}">${l}<i>${n}</i></button>`).join('')}</div>
          ${body}`;
      })()}

      ${u.donations.length ? `<div class="section"><h2>Mes dons</h2></div><div class="card small">${u.donations.slice(0, 5).map((d) => `<div class="row" style="padding:4px 0"><span class="grow">${esc(S.creator(d.creator)?.name || '?')}</span><b>${euro(d.amount)}</b><span class="muted">simulation</span></div>`).join('')}</div>` : ''}
      <button class="btn ghost block me-logout" id="logout">Se déconnecter</button>`;
    $('#edit', pane)?.addEventListener('click', () => profileSheet(() => draw()));
    $('#shareme', pane)?.addEventListener('click', async () => {
      const url = location.origin + location.pathname + '#/c/' + a.id;
      const text = t('Retrouve mes recettes sur Doumouni');
      try { if (navigator.share) { await navigator.share({ title: me.name, text, url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); toast(t('Lien de ta page copié')); } catch { toast(url); }
    });
    pane.querySelector('.me-rtabs')?.addEventListener('click', (e) => { const b = e.target.closest('[data-rtab]'); if (!b) return; rtab = b.dataset.rtab; draw(); });
    $('#logout', pane)?.addEventListener('click', () => { S.logOut(); toast('Tu es déconnecté·e'); draw(); });
    bindFavs(pane);
  }
  draw();
}

// Couleurs de page proposées (douces, lisibles avec du texte blanc)
/** Photo de profil : recadrée au centre en carré de 320 px, en JPEG léger (environ 20 à 40 Ko). */
function squarePhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Ce fichier n’est pas une image.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      if (s < 120) return reject(new Error('Photo trop petite : choisis une image plus grande.'));
      const cv = document.createElement('canvas');
      cv.width = cv.height = 320;
      cv.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 320, 320);
      resolve(cv.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Impossible de lire cette image.')); };
    img.src = url;
  });
}

const COLORS = ['#c0674f', '#b07a3c', '#4f9a76', '#4f9aa6', '#5f84c4', '#8a6bb5', '#c25b84', '#6b6f78'];
export function profileSheet(after) {
  if (!needAccount('Crée un compte pour avoir ton profil de créateur et publier tes recettes.')) return;
  const me = S.get().profile || { name: S.account().name };
  const m = modal(`<h2>${S.get().profile ? 'Mon profil de créateur' : 'Créer mon profil de créateur'}</h2>
    <form id="pf" class="stack" style="margin-top:12px">
      <div class="field"><span class="lbl">Je suis</span>
        <div class="seg" id="pkind" role="radiogroup">
          <button type="button" data-k="cook" class="${!S.eateryOf(me) ? 'on' : ''}">🙂 Membre</button>
          <button type="button" data-k="restaurant" class="${me.kind === 'restaurant' ? 'on' : ''}">🍴 Restaurant</button>
          <button type="button" data-k="fastfood" class="${me.kind === 'fastfood' ? 'on' : ''}">🍔 Fast-food</button>
          <button type="button" data-k="homecook" class="${me.kind === 'homecook' ? 'on' : ''}">🏠 Cuisine maison</button>
        </div>
        ${S.get().profile ? `<span class="hint pk-cond">${S.kindChangeWait() ? `Tu pourras changer de type dans ${S.kindChangeWait()} jour${S.kindChangeWait() > 1 ? 's' : ''}.` : `Tu peux changer de type une fois tous les ${S.KIND_WAIT_DAYS} jours.`}</span>` : ''}
        <span class="hint" id="pkhint">${S.eateryOf(me) ? 'Restaurant, fast-food ou cuisine maison : tu peux publier tes plats sans recette (vitrine), ou avec la recette.' : 'Pour tout le monde : tu partages tes recettes, ou tu aimes simplement découvrir et cuisiner.'}</span></div>
      <div class="field"><label for="pn">Nom affiché</label><input class="in" id="pn" name="name" required minlength="2" maxlength="40" value="${esc(me.name || '')}" placeholder="Ex. : Sarah Dupont"></div>
      <div class="field"><label for="pc">Ville (facultatif)</label><input class="in" id="pc" name="city" maxlength="40" value="${esc(me.city || '')}"></div>
      <div class="stack" id="resto" ${S.eateryOf(me) ? '' : 'hidden'}>
        <div class="hc-only small hc-note" ${me.kind === 'homecook' ? '' : 'hidden'}>Tu vends tes plats faits maison : les clients te contactent par la messagerie Doumouni. Aucun paiement ne passe par Doumouni.</div>
        <div class="field"><label for="pad" class="r-only" ${me.kind === 'homecook' ? 'hidden' : ''}>Adresse</label><label for="pad" class="hc-only" ${me.kind === 'homecook' ? '' : 'hidden'}>Quartier ou ville (pas ton adresse exacte)</label><input class="in" id="pad" name="address" maxlength="120" value="${esc(me.address || '')}" placeholder="Ex. : 8 place du Marché, Nantes"></div>
        <div class="field"><span class="lbl r-only" ${me.kind === 'homecook' ? 'hidden' : ''}>Horaires d’ouverture</span><span class="lbl hc-only" ${me.kind === 'homecook' ? '' : 'hidden'}>Disponibilités (jours et heures)</span>
          <div class="sched" id="sched">${schedRows(me.schedule)}</div>
          <button type="button" class="linkbtn small" id="schedcopy">Copier lundi sur toute la semaine</button></div>
        <div class="field r-only" ${me.kind === 'homecook' ? 'hidden' : ''}><span class="lbl">Service</span>
          <div class="chips wrap" id="pserv">${[['onsite', 'Sur place'], ['takeaway', 'À emporter'], ['delivery', 'Livraison']].map(([v, l]) => `<button type="button" class="chip ${(me.services || ['onsite']).includes(v) ? 'on' : ''}" data-sv="${v}">${l}</button>`).join('')}</div></div>
        <div class="field"><label for="pcur">Monnaie de tes prix</label><select class="in" id="pcur" name="currency">${Object.entries(CURRENCIES).map(([k, c]) => `<option value="${k}" ${(me.currency || detectCurrency()) === k ? 'selected' : ''}>${c.label}</option>`).join('')}</select></div>
        <div class="field"><span class="lbl">Moyens de paiement acceptés</span>
          <div class="chips wrap" id="ppay">${[['cash', 'Espèces'], ['card', 'Carte'], ['interac', 'Virement Interac']].map(([v, l]) => `<button type="button" class="chip ${(me.payments || []).includes(v) ? 'on' : ''}" data-pay="${v}">${l}</button>`).join('')}</div>
          <span class="hint">Pour information seulement : aucun paiement ne passe par Doumouni.</span></div>
        <div class="field" hidden><label for="pho">Disponibilités</label><input class="in" id="pho" name="hours" maxlength="80" value="${esc(me.hours || '')}" placeholder="Ex. : mar–sam, 12h–14h30 et 19h–22h30"><span class="hint">Écris-les comme dans l'exemple pour afficher « Ouvert maintenant ».</span></div>
        <div class="field"><span class="lbl">📍 Position <span class="muted small">(facultatif, pour « Les plus proches »)</span></span>
          <span class="hint hc-only" ${me.kind === 'homecook' ? '' : 'hidden'}>Ta position est arrondie à environ 1 km : ton adresse exacte reste privée.</span>
          <button type="button" class="btn ghost" id="ppos">${me.lat != null ? '✓ Position enregistrée · mettre à jour' : 'Utiliser ma position actuelle'}</button></div>
        <div class="field hc-only" ${me.kind === 'homecook' ? '' : 'hidden'}><span class="lbl">Retrait ou livraison</span>
          <div class="seg" id="pdel">${[['pickup', 'À récupérer'], ['delivery', 'Livraison'], ['both', 'Les deux']].map(([v, l]) => `<button type="button" data-d="${v}" class="${(me.delivery || 'pickup') === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <label class="chk hc-only" ${me.kind === 'homecook' ? '' : 'hidden'}><input type="checkbox" name="permit" value="1" ${me.permitOk ? 'checked' : ''}><span>Je respecte les règles d’hygiène et j’ai les permis demandés dans ma province pour vendre de la nourriture.</span></label>
        <div class="field r-only" ${me.kind === 'homecook' ? 'hidden' : ''}><label for="pph">Téléphone (facultatif)</label><input class="in" id="pph" name="phone" type="tel" maxlength="20" value="${esc(me.phone || '')}"></div>
      </div>
      <div class="field"><label for="pb">Présentation</label><textarea class="in" id="pb" name="bio" maxlength="240" placeholder="Ta cuisine en quelques mots">${esc(me.bio || '')}</textarea></div>
      ${(() => { const cur = me.color || COLORS[0]; const list = COLORS.includes(cur) ? COLORS : [cur, ...COLORS]; return `<div class="field"><span class="lbl">Photo et couleur de ta page</span>
        <div class="pc-prev" id="pcprev" style="--pc:${cur}"><span class="pc-band"></span><img id="pcav" src="${me.photo || avatar(me.name || 'Moi', cur)}" alt=""></div>
        <div class="pc-photo">
          <label class="btn ghost sm" for="pcfile">${icon('camera', { size: 18 })}<span id="pcpick">${me.photo ? 'Changer la photo' : 'Ajouter une photo'}</span></label>
          <input type="file" id="pcfile" accept="image/*" hidden>
          <button type="button" class="linkbtn small" id="pcdel" ${me.photo ? '' : 'hidden'}>Retirer la photo</button>
        </div>
        <span class="hint">Ta photo ou ton logo. Sans photo, ton rond affiche tes initiales sur la couleur choisie.</span>
        <div class="pc-sw" role="radiogroup" aria-label="Couleur de ta page">${list.map((c) => `<label class="pc-dot" style="--pc:${c}"><input type="radio" name="color" value="${c}" ${c === cur ? 'checked' : ''} aria-label="${c}"><span></span></label>`).join('')}</div></div>`; })()}
      <div class="two"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn">Enregistrer</button></div>
    </form>`);
  let photo = me.photo || ''; // photo de profil (image carrée, gardée dans le profil)
  const paintPrev = () => { const c = m.querySelector('input[name="color"]:checked')?.value || COLORS[0]; const n = m.querySelector('[name="name"]')?.value.trim() || me.name || 'Moi'; m.querySelector('#pcprev')?.style.setProperty('--pc', c); const av = m.querySelector('#pcav'); if (av) av.src = photo || avatar(n, c); };
  m.querySelector('#pcfile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { photo = await squarePhoto(f); } catch (err) { toast(t(err.message)); return; }
    m.querySelector('#pcpick').textContent = t('Changer la photo');
    m.querySelector('#pcdel').hidden = false;
    paintPrev();
  });
  m.querySelector('#pcdel')?.addEventListener('click', (e) => { photo = ''; e.currentTarget.hidden = true; m.querySelector('#pcpick').textContent = t('Ajouter une photo'); paintPrev(); });
  m.querySelectorAll('input[name="color"]').forEach((i) => i.addEventListener('change', paintPrev));
  m.querySelector('[name="name"]')?.addEventListener('input', paintPrev);
  let kind = S.eateryOf(me) ? me.kind : 'cook';
  const kind0 = kind;
  m.querySelectorAll('#pkind [data-k]').forEach((b) => (b.onclick = () => {
    if (S.get().profile && b.dataset.k !== kind0 && S.kindChangeWait()) { toast(t('Tu as déjà changé de type récemment. Réessaie plus tard.')); return; }
    kind = b.dataset.k;
    m.querySelectorAll('#pkind [data-k]').forEach((x) => x.classList.toggle('on', x === b));
    $('#resto', m).hidden = kind === 'cook';
    m.querySelectorAll('.hc-only').forEach((x) => (x.hidden = kind !== 'homecook'));
    m.querySelectorAll('.r-only').forEach((x) => (x.hidden = kind === 'homecook'));
    $('#pkhint', m).textContent = t(kind !== 'cook' ? 'Restaurant, fast-food ou cuisine maison : tu peux publier tes plats sans recette (vitrine), ou avec la recette.' : 'Pour tout le monde : tu partages tes recettes, ou tu aimes simplement découvrir et cuisiner.');
  }));
  let delivery = me.delivery || 'pickup';
  const services = new Set(me.services || ['onsite']);
  const payments = new Set(me.payments || []);
  $('#pserv', m)?.addEventListener('click', (e) => { const b = e.target.closest('[data-sv]'); if (!b) return; services.has(b.dataset.sv) ? services.delete(b.dataset.sv) : services.add(b.dataset.sv); b.classList.toggle('on', services.has(b.dataset.sv)); });
  $('#ppay', m)?.addEventListener('click', (e) => { const b = e.target.closest('[data-pay]'); if (!b) return; payments.has(b.dataset.pay) ? payments.delete(b.dataset.pay) : payments.add(b.dataset.pay); b.classList.toggle('on', payments.has(b.dataset.pay)); });
  bindSched(m);
  $('#pdel', m)?.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; delivery = b.dataset.d; m.querySelectorAll('#pdel [data-d]').forEach((x) => x.classList.toggle('on', x === b)); });
  let pos = null;
  const pb = $('#ppos', m);
  if (pb) pb.onclick = () => {
    if (!navigator.geolocation) { toast('Ton téléphone ne donne pas sa position.'); return; }
    navigator.geolocation.getCurrentPosition((p) => { const r2 = (x) => (kind === 'homecook' ? Math.round(x * 100) / 100 : x); pos = { lat: r2(p.coords.latitude), lng: r2(p.coords.longitude) }; pb.textContent = t('✓ Position enregistrée · mettre à jour'); }, () => toast('Position refusée.'), { timeout: 10000 });
  };
  $('#pf', m).onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = fd.get('name').trim();
    if (name.length < 2) return;
    if (kind === 'homecook' && !fd.get('permit')) { toast(t('Coche la case sur l’hygiène et les permis pour vendre tes plats.')); return; }
    if ((kind === 'restaurant' || kind === 'fastfood') && !fd.get('address').trim()) { toast(t('Indique l’adresse de ton restaurant.')); return; }
    if (kind === 'homecook' && !fd.get('address').trim()) { toast(t('Indique ton quartier ou ta ville.')); return; }
    if (kind === 'cook' && kind0 !== 'cook' && S.myDishCount() && !confirm(t('Tes plats sans recette seront masqués (pas supprimés). Ils réapparaîtront si tu redeviens restaurant ou cuisine maison. Continuer ?'))) return;
    const handle = '@' + S.norm(name).replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
    const color = fd.get('color') || COLORS[0];
    const resto = kind !== 'cook' ? { address: fd.get('address').trim(), hours: fd.get('hours').trim(), phone: kind === 'homecook' ? '' : fd.get('phone').trim(), payments: [...payments], services: kind === 'homecook' ? [] : [...services], schedule: readSched(m), currency: fd.get('currency') || 'EUR', hours: '', delivery: kind === 'homecook' ? delivery : '', permitOk: kind === 'homecook' ? new Date().toISOString() : '', lat: pos?.lat ?? me.lat ?? null, lng: pos?.lng ?? me.lng ?? null } : { address: '', hours: '', phone: '', lat: null, lng: null };
    S.setProfile({ name, city: fd.get('city').trim(), bio: fd.get('bio').trim(), color, handle, photo, avatar: photo || avatar(name, color), kind, ...resto });
    closeModal();
    toast('Profil enregistré');
    if (after) after();
    else rerender();
  };
}

/** Pages #/suivis (comptes que je suis) et #/followers (qui me suit). */
export function followListView(v, kind) {
  const a = S.account();
  if (!a) { go('#/compte'); return; }
  const following = kind === 'suivis';
  const draw = () => {
    const list = following ? S.followingList() : S.followersOf(a.id);
    const reqs = following ? [] : S.followRequests();
    v.innerHTML = `<div class="top">${backBtn()}<h1>${following ? 'Abonnements' : 'Followers'}</h1></div>
      ${reqs.length ? `<div class="section"><h2>Demandes d’abonnement</h2><span class="small muted">${reqs.length}</span></div>
        <div class="card me-list">${reqs.map((c) => `<div class="me-row fl-row">${c.avatar ? `<img class="fl-av" src="${c.avatar}" alt="">` : `<span class="me-si">${icon('user', { size: 20 })}</span>`}<span class="grow"><b data-notr>${esc(c.name)}</b><span class="me-rs">veut te suivre</span></span><button class="btn sm" data-acc="${esc(c.id)}">Accepter</button><button class="btn ghost sm" data-ref="${esc(c.id)}" aria-label="Refuser">✕</button></div>`).join('')}</div>
        <div class="section"><h2>Followers</h2></div>` : ''}
      ${list.length ? `<div class="card me-list">${list.map((c) => `<div class="me-row fl-row">
          ${c.avatar ? `<img class="fl-av" src="${c.avatar}" alt="">` : `<span class="me-si">${icon('user', { size: 20 })}</span>`}
          ${c.noPage ? `<span class="grow"><b data-notr>${esc(c.name)}</b></span>` : `<a class="grow" href="#/c/${esc(c.id)}"><b data-notr>${esc(c.name)}</b>${c.handle ? `<span class="me-rs" data-notr>${esc(c.handle)}</span>` : ''}</a>`}
          ${following ? `<button class="btn ghost sm" data-unf="${esc(c.id)}">Ne plus suivre</button>` : ''}
        </div>`).join('')}</div>`
      : `<div class="empty"><div class="big">${icon('user', { size: 38 })}</div><p>${following ? 'Tu ne suis personne. Touche « Suivre » sur la page d’un créateur.' : 'Personne ne te suit encore. Publie des recettes pour te faire connaître.'}</p></div>`}`;
  };
  v.addEventListener('click', (e) => {
    const acc = e.target.closest('[data-acc], [data-ref]');
    if (acc) { S.answerFollow(acc.dataset.acc || acc.dataset.ref, !!acc.dataset.acc); toast(acc.dataset.acc ? 'Demande acceptée' : 'Demande refusée'); draw(); return; }
    const b = e.target.closest('[data-unf]');
    if (!b) return;
    S.toggleFollow(b.dataset.unf);
    toast('Tu ne suis plus ce compte');
    draw();
  });
  draw();
}
const backBtn = () => `<a class="iconbtn" href="#/moi" aria-label="Retour">${icon('back')}</a>`;

// ---- Éditeur d'horaire : un jour par ligne, ouvert/fermé, une ou deux plages ----
const SCHED_DAYS = [[1, 'Lundi'], [2, 'Mardi'], [3, 'Mercredi'], [4, 'Jeudi'], [5, 'Vendredi'], [6, 'Samedi'], [0, 'Dimanche']];
function schedRows(s = {}) {
  return SCHED_DAYS.map(([d, name]) => {
    const sl = s?.[d] || [];
    const open = sl.length > 0;
    const a = sl[0] || ['11:30', '14:30'];
    const b = sl[1];
    return `<div class="sd-row ${open ? '' : 'off'}" data-day="${d}">
      <label class="sd-day"><input type="checkbox" ${open ? 'checked' : ''} data-sdon><span>${name}</span></label>
      <div class="sd-slots">
        <span class="sd-closed">Fermé</span>
        <div class="sd-slot"><input type="time" value="${a[0]}" data-s="0a"><span>–</span><input type="time" value="${a[1]}" data-s="0b"></div>
        <div class="sd-slot sd-2" ${b ? '' : 'hidden'}><input type="time" value="${b ? b[0] : '18:00'}" data-s="1a"><span>–</span><input type="time" value="${b ? b[1] : '22:00'}" data-s="1b"><button type="button" class="sd-x" data-sdrm aria-label="Retirer">✕</button></div>
        <button type="button" class="linkbtn small sd-add" data-sdadd ${b ? 'hidden' : ''}>+ ${t('Deuxième plage')}</button>
      </div></div>`;
  }).join('');
}
function bindSched(m) {
  const box = $('#sched', m);
  if (!box) return;
  box.addEventListener('change', (e) => { if (e.target.dataset.sdon !== undefined) e.target.closest('.sd-row').classList.toggle('off', !e.target.checked); });
  // Toucher le nom du jour fermé l'ouvre ; modifier une heure ouvre aussi le jour
  box.addEventListener('input', (e) => { if (e.target.type === 'time') { const row = e.target.closest('.sd-row'); const cb = row.querySelector('[data-sdon]'); if (!cb.checked) { cb.checked = true; row.classList.remove('off'); } } });
  box.addEventListener('click', (e) => {
    const row = e.target.closest('.sd-row');
    if (e.target.closest('[data-sdadd]')) { $('.sd-2', row).hidden = false; e.target.closest('[data-sdadd]').hidden = true; }
    if (e.target.closest('[data-sdrm]')) { $('.sd-2', row).hidden = true; $('[data-sdadd]', row).hidden = false; }
  });
  $('#schedcopy', m)?.addEventListener('click', () => {
    const src = box.querySelector('[data-day="1"]');
    box.querySelectorAll('.sd-row').forEach((row) => {
      if (row === src) return;
      row.querySelector('[data-sdon]').checked = src.querySelector('[data-sdon]').checked;
      row.classList.toggle('off', !src.querySelector('[data-sdon]').checked);
      row.querySelectorAll('input[type="time"]').forEach((inp) => (inp.value = src.querySelector(`[data-s="${inp.dataset.s}"]`).value));
      $('.sd-2', row).hidden = $('.sd-2', src).hidden;
      $('[data-sdadd]', row).hidden = $('[data-sdadd]', src).hidden;
    });
    toast(t('Horaire copié sur toute la semaine'));
  });
}
function readSched(m) {
  const out = {};
  m.querySelectorAll('#sched .sd-row').forEach((row) => {
    if (!row.querySelector('[data-sdon]').checked) return;
    const v = (k) => row.querySelector(`[data-s="${k}"]`).value;
    const slots = [[v('0a'), v('0b')]];
    if (!$('.sd-2', row).hidden) slots.push([v('1a'), v('1b')]);
    out[row.dataset.day] = slots.filter(([a, b]) => a && b);
  });
  return out;
}
