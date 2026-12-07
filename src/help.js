// Centre d'aide (#/aide) : questions classées par thème, recherche, « Signaler un problème » et mes signalements.
import * as S from './store.js';
import { t, loc } from './i18n.js';
import { esc, $, toast, modal, closeModal, back, resetHints } from './ui.js';
import { icon } from './icons.js';

// [question, réponse, lien facultatif, texte du lien]
const FAQ = [
  { id: 'start', ic: 'home', title: 'Bien démarrer', q: [
    ['Faut-il un compte ?', 'Non pour regarder les recettes. Oui pour garder tes favoris sur ton compte, publier, commenter, écrire des messages et recevoir des jetons.', '#/compte', 'Créer un compte'],
    ['Comment changer la langue ?', 'Paramètres → Réglages rapides → Langue : français, anglais ou espagnol.', '#/parametres/preferences', 'Ouvrir les préférences'],
    ['Comment installer Doumouni sur mon téléphone ?', 'Ouvre l’application dans le navigateur puis « Ajouter à l’écran d’accueil » (sur iPhone : Partager → « Sur l’écran d’accueil »). Elle s’ouvre ensuite en plein écran, comme une application.'],
    ['Comment revoir l’accueil et les astuces ?', 'Touche le bouton ci-dessous : l’écran de bienvenue et les astuces réapparaissent.', 'hints', 'Revoir les astuces'],
  ] },
  { id: 'recipes', ic: 'chef', title: 'Recettes', q: [
    ['Comment publier une recette ?', 'Touche « Publier » en bas : 4 parties (le plat, les ingrédients, les étapes, vérifier). Chaque étape a une explication et une photo.', '#/publier', 'Publier une recette'],
    ['Pourquoi ma recette est refusée ?', 'Une recette doit être complète : une quantité et une unité pour chaque ingrédient, chaque étape bien expliquée, et la photo du plat fini. Les photos des étapes sont facultatives. Les pastilles rouges « ! » montrent ce qui manque.'],
    ['Comment modifier ou supprimer ma recette ?', 'Ouvre ta recette : les boutons « Modifier » et « Supprimer » sont en bas de la page.'],
    ['Comment retrouver une recette ?', 'Touche le cœur : elle est gardée dans « Favoris ». Tu peux aussi chercher par plat, ingrédient ou créateur.', '#/favoris', 'Voir mes favoris'],
    ['Que faire avec ce que j’ai ?', 'Tape les ingrédients que tu as : Doumouni te montre les recettes publiées qui en sont proches, et ce qu’il te manque.', '#/frigo', 'Avec mes ingrédients'],
    ['Comment marche le mode cuisine ?', 'Sur une recette, touche « Commencer à cuisiner » : une étape à la fois, en grand, l’écran reste allumé et un minuteur est prêt pour chaque étape.'],
  ] },
  { id: 'courses', ic: 'cart', title: 'Liste de courses', q: [
    ['Comment faire ma liste de courses ?', 'Sur une recette, touche « Ajouter à ma liste de courses ». Tu peux aussi y écrire tes propres articles, avec la quantité si tu veux, sans compte. La liste se trouve dans « Moi » → « Courses ».', '#/courses', 'Ouvrir la liste de courses'],
    ['Comment retirer un article ou changer sa quantité ?', 'Touche le X à droite de l’article pour le retirer. Pour changer la quantité (boîte, bouteille, kg…), touche la pastille à côté de son nom.'],
    ['Puis-je avoir plusieurs listes ?', 'Oui : touche « + Nouvelle liste » en haut. Chaque liste a son nom et sa date. L’icône d’enregistrement garde la liste et en ouvre une nouvelle.'],
    ['Comment partager ma liste ?', 'En bas de la liste, « Partager ma liste » : « Copier » pour la coller dans une conversation, ou « Partager » pour l’envoyer par WhatsApp, SMS, Instagram…'],
  ] },
  { id: 'feed', ic: 'film', title: 'Fil et vidéos', q: [
    ['Comment utiliser le fil ?', 'Glisse vers le haut pour la recette suivante, à gauche ou à droite pour passer de « Pour toi » à « Suivis » et « Où manger ». Touche deux fois une vidéo pour l’aimer.', '#/fil', 'Ouvrir le fil'],
    ['Les vidéos se lancent toutes seules, comment l’éviter ?', 'Paramètres → Vidéos → Lecture automatique des vidéos : Toujours, Wi-Fi seulement ou Jamais. Tu peux aussi activer ou couper le son par défaut.', '#/parametres/preferences', 'Ouvrir les préférences'],
    ['Comment ne voir que les recettes qui me conviennent ?', 'Paramètres → Régimes et allergies : choisis tes régimes et tes allergies. Les recettes qui ne conviennent pas sont masquées.', '#/parametres/food', 'Choisir mes goûts'],
  ] },
  { id: 'social', ic: 'comment', title: 'Réseau', q: [
    ['Suivre ou soutenir ?', 'Suivre est gratuit. Pour remercier un créateur, offre-lui des jetons depuis sa page ou ses recettes.'],
    ['Où voir mes notifications et mes messages ?', 'En haut de l’accueil : la cloche pour les notifications, la bulle pour les messages. Pour écrire à quelqu’un, va sur sa page et touche « Message ».', '#/notifs', 'Voir mes notifications'],
    ['Comment choisir les notifications que je reçois ?', 'Paramètres → Notifications : choisis chaque type, ou mets-les toutes en pause.', '#/parametres/notifications', 'Régler mes notifications'],
    ['Comment mentionner quelqu’un ?', 'Dans un commentaire, écris @ suivi de son nom d’utilisateur. La personne reçoit une notification, si ses réglages le permettent.'],
    ['Quelqu’un me dérange, que faire ?', 'Va sur sa page et touche « Bloquer » : ses recettes disparaissent pour toi et tu ne le suis plus. Tu peux aussi choisir qui peut te commenter, t’écrire et te mentionner.', '#/parametres/interactions', 'Interactions et visibilité'],
  ] },
  { id: 'tokens', ic: 'coin', title: 'Jetons et soutien', q: [
    ['À quoi servent les jetons ?', 'À soutenir les créateurs que tu aimes et, pour les restos, à mettre un plat en avant. Toutes les recettes sont gratuites. 10 jetons sont offerts à l’inscription.', '#/jetons', 'Mon porte-monnaie'],
    ['Est-ce que je paie vraiment ?', 'Pas encore : dans cette version, les jetons sont simulés. Aucun argent n’est encaissé.'],
  ] },
  { id: 'restos', ic: 'plate', title: 'Où manger', q: [
    ['Je suis restaurateur, comment me faire connaître ?', 'Choisis « Restaurant » ou « Fast-food » dans ton profil, publie tes plats (avec ou sans recette) et mets-les en avant dans le fil.'],
    ['Comment trouver un resto près de moi ?', 'Dans le fil, onglet « Où manger », touche « Trier par distance ». Ta position sert seulement à trier les restaurants et la cuisine maison, sur le moment : elle n’est pas gardée.', '#/fil', 'Ouvrir le fil'],
  ] },
  { id: 'account', ic: 'lock', title: 'Compte et sécurité', q: [
    ['J’ai oublié mon mot de passe', 'Dans cette version, ton compte reste sur ton téléphone : il n’y a pas encore de récupération par e-mail. Garde ton mot de passe dans un endroit sûr. Une fois connecté·e, tu peux le changer dans Paramètres.'],
    ['Comment rendre mon compte privé ?', 'Paramètres → Confidentialité → Compte privé : seules les personnes qui te suivent voient tes recettes.', '#/parametres/interactions', 'Rendre mon compte privé'],
    ['Comment récupérer mes données ?', 'Paramètres → Mes données → « Télécharger mes données » : un fichier avec tout ce que l’application garde sur toi.', '#/parametres/compte', 'Compte et activité'],
    ['Comment supprimer mon compte ?', 'Paramètres → Profil et compte → « Supprimer mon compte ». Ton compte, tes recettes et tes données sont effacés de cet appareil.', '#/parametres/compte', 'Compte et activité'],
  ] },
];

const CAT_C = { start: 'var(--accent)', recipes: 'var(--c-bakery)', courses: 'var(--c-fresh)', feed: 'var(--c-dairy)', social: 'var(--c-home)', tokens: 'var(--gold)', restos: 'var(--c-meat)', account: 'var(--c-drinks)' };
// Les questions qu'on pose le plus, en raccourcis tout en haut
const POPULAR = ['Faut-il un compte ?', 'Comment faire ma liste de courses ?', 'Comment publier une recette ?', 'J’ai oublié mon mot de passe'];
const ALL_Q = () => FAQ.flatMap((c) => c.q);

const REPORT_KINDS = [['content', 'Un contenu inapproprié'], ['offtopic', 'Pas de la cuisine'], ['scam', 'Arnaque ou faux compte'], ['adult', 'Contenu pornographique ou choquant'], ['copy', 'Copie de mon travail'], ['bug', 'Un bug'], ['account', 'Mon compte'], ['idea', 'Une idée']];
const kindLabel = (k) => (REPORT_KINDS.find(([id]) => id === k) || REPORT_KINDS[0])[1];
const norm = (s) => t(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function helpView(v) {
  let query = '';
  let openCat = null;
  const answer = ([q, a, href, label]) => `<details class="set-details hq"><summary>${q}</summary>
      <p class="small">${a}</p>${href ? (href.startsWith('#') ? `<a class="btn ghost sm hq-go" href="${href}">${label}</a>` : `<button class="btn ghost sm hq-go" data-act="${href}">${label}</button>`) : ''}</details>`;
  const results = () => {
    if (!query) return '';
    const words = norm(query).split(/\s+/).filter(Boolean);
    const found = FAQ.flatMap((c) => c.q).filter((x) => { const hay = norm(x[0]) + ' ' + norm(x[1]); return words.every((w) => hay.includes(w)); });
    return found.length ? `<div class="card set list">${found.map(answer).join('')}</div>`
      : `<div class="empty" style="padding:24px 8px"><p>Aucune réponse trouvée.<br>Essaie un autre mot, ou écris-nous.</p></div>`;
  };
  let openPop = null;
  const popular = () => `<div class="hp-chips">${POPULAR.map((q) => `<button type="button" class="chip ${openPop === q ? 'on' : ''}" data-pop="${esc(q)}">${q}</button>`).join('')}</div>
      ${openPop ? (() => { const x = ALL_Q().find((y) => y[0] === openPop); return x ? `<div class="card set list hp-ans">${answer(x).replace('<details ', '<details open ')}</div>` : ''; })() : ''}`;
  const list = () => (query ? results() : `<div class="section set-h2"><h2>Les plus demandées</h2></div>${popular()}<div class="section set-h2"><h2>Par thème</h2></div><div class="card hc-all">` + FAQ.map((c) => `
      <div class="hc ${openCat === c.id ? 'open' : ''}" style="--c:${CAT_C[c.id] || 'var(--accent)'}">
        <button class="hc-h" data-cat="${c.id}" aria-expanded="${openCat === c.id}"><span class="sz-ic">${icon(c.ic, { size: 20 })}</span><span class="grow">${c.title}</span><span class="hc-n">${c.q.length}</span>${icon('next', { size: 18, cls: 'hc-chev' })}</button>
        ${openCat === c.id ? `<div class="hc-qs">${c.q.map(answer).join('')}</div>` : ''}
      </div>`).join('') + '</div>');
  const draw = () => {
    const mine = S.reports();
    v.innerHTML = `<div class="top">${back('#/parametres/aide')}<h1>Centre d'aide</h1></div>
      <form class="searchbar" id="hs" role="search"><input type="search" name="q" value="${esc(query)}" placeholder="Pose ta question : vidéo, jetons, mot de passe…" aria-label="Chercher dans l’aide" enterkeyhint="search"></form>
      <div id="hl" class="stack" style="margin-top:14px">${list()}</div>
      <div class="card hc-contact">
        <b>Tu n’as pas trouvé ta réponse ?</b>
        <p class="small muted" style="margin:4px 0 10px">Écris-nous : un bug, un contenu qui te dérange, une idée…</p>
        <button class="btn block" id="report">${icon('comment', { size: 18 })}<span>Signaler un problème</span></button>
        <button class="btn ghost block" id="hcontact" style="margin-top:8px">${icon('share', { size: 18 })}<span>Nous contacter par courriel</span></button>
      </div>
      ${mine.length ? `<div class="section"><h2>Mes signalements</h2><span class="small muted">${mine.length}</span></div>
        <div class="card set list">${mine.slice(0, 10).map((r) => `<div class="set-row set-pad hr"><span class="grow"><b class="small">${kindLabel(r.kind)}</b><span class="small muted set-sub" data-notr>${esc(r.text.length > 90 ? r.text.slice(0, 90) + '…' : r.text)}</span></span><span class="small muted">${new Date(r.at).toLocaleDateString(loc())}</span></div>`).join('')}</div>
        <p class="small muted" style="margin:8px 2px">En attente : ils seront envoyés à l’équipe quand le serveur commun existera.</p>` : ''}`;
    const f = $('#hs', v);
    f.onsubmit = (e) => { e.preventDefault(); f.q.blur(); };
    f.q.oninput = () => { query = f.q.value.trim(); $('#hl', v).innerHTML = list(); };
  };
  v.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pop) { openPop = openPop === b.dataset.pop ? null : b.dataset.pop; $('#hl', v).innerHTML = list(); return; }
    if (b.dataset.cat) { openCat = openCat === b.dataset.cat ? null : b.dataset.cat; $('#hl', v).innerHTML = list(); }
    else if (b.id === 'report') reportSheet(draw);
    else if (b.id === 'hcontact') import('./settingsView.js').then((m) => m.contactSheet());
    else if (b.dataset.act === 'hints') replayHints();
  });
  draw();
}

/** Revoir l'écran de bienvenue et les astuces. */
export function replayHints() {
  resetHints();
  try {
    localStorage.removeItem('doumouni.welcome');
  } catch { /* */ }
  location.hash = '#/';
  location.reload();
}

/** Fenêtre « Signaler un problème » (type + message). */
export function reportSheet(done, about = '') {
  let kind = about ? 'content' : 'bug';
  const m = modal(`<h2>${about ? t('Signaler un contenu') : t('Signaler un problème')}</h2>
    ${about ? `<p class="small rp-about" data-notr>${esc(about)}</p>` : ''}
    <p class="small muted">De quoi s’agit-il ?</p>
    <div class="chips wrap" id="rk">${REPORT_KINDS.map(([id, label]) => `<button type="button" class="chip ${id === kind ? 'on' : ''}" data-k="${id}">${label}</button>`).join('')}</div>
    <form id="rpf" class="stack" style="margin-top:10px"><textarea class="in" name="text" maxlength="2000" required placeholder="Ex. : la vidéo ne se lance pas sur la recette…"></textarea>
      <p class="small muted" style="margin:0">Ton message est gardé sur l'appareil et sera envoyé quand le serveur commun existera.</p>
      <div class="errmsg" id="rperr" role="alert"></div>
      <div class="two"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn">Envoyer</button></div></form>`);
  $('#rk', m).onclick = (e) => {
    const c = e.target.closest('[data-k]');
    if (!c) return;
    kind = c.dataset.k;
    m.querySelectorAll('#rk .chip').forEach((x) => x.classList.toggle('on', x === c));
  };
  $('#rpf', m).onsubmit = (ev) => {
    ev.preventDefault();
    const text = ev.target.text.value.trim();
    if (text.length < 5) { $('#rperr', m).textContent = t('Explique en quelques mots, s’il te plaît.'); return; }
    S.addReport(about ? `[${about}] ${text}` : text, kind);
    closeModal();
    toast('Merci ! Ton signalement est enregistré');
    done?.();
  };
}
