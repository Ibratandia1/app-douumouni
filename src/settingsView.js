// Écran « Paramètres » (#/parametres) en 4 zones, chacune sur sa page (#/parametres/<zone>) :
// Préférences · Interactions et visibilité · Compte et activité · Assistance et informations.
// + pages Conditions d'utilisation et Confidentialité.
import * as S from './store.js';
import { lang, setLang, loc, t, langChoices, LANGS } from './i18n.js';
import { settings, setSetting } from './settings.js';
import { DIETS, ALLERGENS } from './diet.js';
import { esc, $, toast, modal, closeModal, back, resetHints, fmtTime } from './ui.js';
import { icon } from './icons.js';
import { profileSheet } from './account.js';
import { go, rerender, screenToday } from './app.js';
import { avatar } from './illus.js';
import { reportSheet, replayHints } from './help.js';
import { KINDS } from './inbox.js';
import { convertPage, bindConvert } from './convert.js';

import { VERSION, CONTACT_EMAIL } from './settings.js';
export { VERSION };
const mo = (b) => (b < 1e6 ? `${Math.max(0, Math.round(b / 1024))} Ko` : `${(b / 1048576).toFixed(1).replace('.', ',')} Mo`);

const seg = (key, value, opts, extra = '') => `<div class="seg" role="radiogroup" data-seg="${key}" ${extra}>${opts.map(([v, label]) => `<button type="button" role="radio" aria-checked="${v === value}" class="${v === value ? 'on' : ''}" data-v="${v}">${label}</button>`).join('')}</div>`;
const sw = (key, on) => `<label class="switch"><input type="checkbox" data-sw="${key}" ${on ? 'checked' : ''}><span></span></label>`;
const head = (ic, title) => `<div class="section set-h">${icon(ic, { size: 18 })}<h2>${title}</h2></div>`;
const link = (attrs, label, cls = '') => `<${attrs.startsWith('href') ? 'a' : 'button'} class="set-link ${cls}" ${attrs}><span class="grow">${label}</span>${icon('next', { size: 18 })}</${attrs.startsWith('href') ? 'a' : 'button'}>`;
const soon = ' <span class="badge soon">Bientôt</span>';

const ZONES = [
  { id: 'compte', group: 'Mon compte', ic: 'user', title: 'Profil et compte', desc: 'Profil, mot de passe, déconnexion' },
  { id: 'parental', group: 'Mon compte', ic: 'user', title: 'Contrôle parental', desc: 'Commentaires et conversations, avec un code' },
  { id: 'stats', group: 'Mon compte', ic: 'chart', title: 'Statistiques', desc: 'Followers, j’aime, jetons' },
  { id: 'privacy', group: 'Confidentialité et sécurité', ic: 'lock', title: 'Confidentialité', desc: 'Compte privé, ce que les autres voient' },
  { id: 'messages', group: 'Confidentialité et sécurité', ic: 'comment', title: 'Messages et commentaires', desc: 'Qui peut t’écrire, filtres' },
  { id: 'blocked', group: 'Confidentialité et sécurité', ic: 'block', title: 'Comptes bloqués', desc: 'Voir et débloquer' },
  { id: 'food', group: 'Mon alimentation', ic: 'leaf', title: 'Régimes et allergies', desc: 'Ce que tu ne veux pas voir' },
  { id: 'display', group: 'Application', ic: 'sun', title: 'Apparence et langue', desc: 'Thème, taille du texte, langue' },
  { id: 'videos', group: 'Application', ic: 'film', title: 'Vidéos', desc: 'Lecture automatique, son' },
  { id: 'notifications', group: 'Application', ic: 'bell', title: 'Notifications', desc: 'Ce que tu veux recevoir' },
  { id: 'data', group: 'Application', ic: 'disk', title: 'Mes données', desc: 'Activité, historique, stockage' },
  { id: 'convert', group: 'Outils de cuisine', ic: 'cup', title: 'Convertisseur', desc: 'Grammes, volumes, °C et °F' },
  { id: 'aide', group: 'Aide', ic: 'info', title: 'Aide et informations', desc: 'Aide, signaler un problème, conditions' },
];
// Anciennes adresses (liens déjà partagés, aide) → nouvelle partie
const ALIAS = { preferences: 'display', interactions: 'privacy' };

// Couleur de chaque zone (pastille de l'icône)
const ZC = { parental: 'var(--c-bakery)', compte: 'var(--c-fresh)', stats: 'var(--c-dairy)', privacy: 'var(--c-home)', messages: 'var(--c-drinks)', blocked: 'var(--c-meat)', food: 'var(--c-fresh)', display: 'var(--accent)', videos: 'var(--c-dairy)', notifications: 'var(--gold)', data: 'var(--c-pantry)', aide: 'var(--gold)', convert: 'var(--c-pantry)' };

// Index de la recherche : [texte du réglage tel qu'affiché, zone, mots en plus]
const INDEX = [
  ['Convertisseur', 'convert', 'conversion mesure grammes volume tasse cuillère température four celsius fahrenheit converter measure cup oven'],
  ['Inviter mes amis', 'aide', 'partager inviter amis share invite friends'], ['À propos de Doumouni', 'aide', 'histoire bambara about story'],
  ['Nous contacter', 'aide', 'contact courriel email mail écrire partenariat presse'],
  ['Contrôle parental', 'parental', 'enfant parent enfants kids child parental control'],
  ['Cacher ma ville', 'privacy', 'ville localisation city location'], ['Verrouiller l’appli avec un code', 'privacy', 'code pin verrou sécurité lock'], ['Ce que les autres voient de moi', 'privacy', 'aperçu profil public preview'],
  ['Valider les mentions', 'messages', 'mention @ approuver approve'], ['Comptes restreints', 'blocked', 'restreindre restrict'], ['Effacer automatiquement après 30 jours', 'data', 'historique auto supprimer history'], ['Règles de la communauté', 'aide', 'règles interdit rules community'],
  ['Mode restreint', 'food', 'alcool enfants vin restricted alcohol kids'], ['Filtrer les commentaires blessants', 'messages', 'insultes grossier filtre offensive filter'],
  ['Mots à masquer', 'messages', 'mots cacher filtre mute words'], ['Suggérer mon compte aux autres', 'privacy', 'suggestion découvrir suggest'],
  ['Autoriser le partage de mes recettes', 'privacy', 'partager lien whatsapp share'],
  ['Langue', 'display', 'français anglais english french'], ['Thème', 'display', 'apparence sombre clair nuit couleur dark light night colour theme'], ['Taille du texte', 'display', 'police grand lire font size big'],
  ['Lecture automatique des vidéos', 'videos', 'wifi données autoplay data video'], ['Son activé par défaut', 'videos', 'volume muet sound mute'], ['Réduire les animations', 'display', 'mouvement motion animation'],
  ['Régimes', 'food', 'végétarien végan sans gluten lactose goûts vegetarian vegan diet'], ['Allergies à éviter', 'food', 'allergène arachide allergy peanut'],
  ['Qui peut voir mes followers et abonnements', 'privacy', 'abonnés followers visibilité'], ['Demandes de messages', 'messages', 'inconnus requests'],
  ['Tout mettre en pause', 'notifications', 'notifications silence pause mute'], ['Ce que je veux voir', 'notifications', 'notifications followers commentaires jetons messages comments tokens'],
  ['Compte privé', 'privacy', 'visibilité public private visibility'], ['Favoris visibles sur mon profil', 'privacy', 'visibilité visibility favourites'], ["Masquer le nombre de « j'aime »", 'privacy', 'like coeur heart'],
  ['Qui peut commenter mes recettes', 'messages', 'avis commentaire review comment'], ["Qui peut m'envoyer un message", 'messages', 'messages privés message dm'], ['Qui peut me mentionner', 'messages', '@ mention'],
  ['Comptes bloqués', 'blocked', 'bloquer débloquer block unblock'],
  ['Modifier mon profil', 'compte', 'photo nom créateur restaurant profile name'], ['Changer le mot de passe', 'compte', 'sécurité password security'], ['Se déconnecter', 'compte', 'déconnexion logout sign out'],
  ['Supprimer mon compte', 'compte', 'effacer delete account'], ['Ton activité', 'data', 'statistiques stats activity'], ['Vues récemment', 'data', 'historique history'],
  ['Télécharger mes données', 'data', 'export confidentialité download data privacy'], ['Vider le cache', 'data', 'place stockage storage space cache'], ['Tout effacer sur cet appareil', 'data', 'réinitialiser reset erase'],
  ["Centre d'aide", 'aide', 'question faq help'], ['Signaler un problème', 'aide', 'bug contact report problem'], ['Revoir les astuces et l’accueil', 'aide', 'tutoriel tutorial tips welcome'],
  ["Conditions d'utilisation", 'aide', 'cgu règles terms rules'], ['Confidentialité', 'aide', 'données vie privée privacy data'],
];
const fold = (s) => t(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function settingsView(v, zone, params = {}) {
  zone = ALIAS[zone] || zone;
  const Z = ZONES.find((z) => z.id === zone);
  if (zone && !Z) { go('#/parametres'); return; }
  let query = '';

  const draw = () => {
    if (!Z) return home();
    v.innerHTML = `<div class="top">${back('#/parametres' + (Z.parent ? '/' + Z.parent : ''))}<h1>${Z.title}</h1></div>${PAGES[Z.id]()}`;
    if (Z.id === 'data') usage();
    if (Z.id === 'convert') bindConvert(v);
  };
  // Arrivée depuis la recherche : on montre le réglage demandé
  const focus = (label) => {
    const want = t(label).trim();
    const el = [...v.querySelectorAll('.set-row .grow, .set-l, .set-link .grow, h2, summary')].find((x) => (x.firstChild?.textContent || x.textContent).trim() === want);
    const box = el?.classList.contains('set-l') ? el.parentElement : el?.closest('.set-row, .set-link, .card, .section') || el;
    if (!box) return;
    box.scrollIntoView({ block: 'center' });
    box.classList.add('set-hit');
  };

  // Valeur actuelle de chaque zone, visible sans l'ouvrir
  const summary = (id) => {
    const st = settings();
    const a = S.account();
    const p = a ? S.privacy() : null;
    if (id === 'compte') return a ? a.email : 'Pas connecté·e';
    if (id === 'parental') return a ? (S.parental().on ? 'Activé' : 'Désactivé') : 'Crée un compte pour choisir';
    if (id === 'stats') { if (!a) return 'Crée un compte pour voir tes chiffres'; const T = S.creatorStats().totals; return `${T.followers} follower${T.followers > 1 ? 's' : ''} · ${T.likes} j’aime`; }
    if (id === 'privacy') return a ? (p.private ? 'Compte privé' : 'Compte public') : 'Crée un compte pour choisir';
    if (id === 'messages') return [st.commentFilter ? 'Filtre activé' : '', a ? ({ all: 'Messages : tout le monde', followers: 'Messages : mes followers', nobody: 'Messages : personne' }[p.messages]) : ''].filter(Boolean).join(' · ');
    if (id === 'blocked') { const n = S.blocked().length; return n ? `${n} bloqué${n > 1 ? 's' : ''}` : 'Aucun'; }
    if (id === 'food') { const n = S.diet().length + S.allergies().length + (st.restricted ? 1 : 0); return n ? `${n} choisi${n > 1 ? 's' : ''}` : 'Aucun'; }
    if (id === 'display') return [({ en: 'English', es: 'Español' }[lang()] || 'Français'), { light: 'Clair', dark: 'Sombre', auto: 'Thème automatique' }[st.theme]].join(' · ');
    if (id === 'videos') return { always: 'Toujours', wifi: 'Wi-Fi seulement', never: 'Jamais' }[st.autoplay];
    if (id === 'notifications') return st.notif.pause ? 'En pause' : 'Activées';
    if (id === 'data') return a ? `${S.activity().recipes} recette${S.activity().recipes > 1 ? 's' : ''} · ${S.activity().favorites} favori${S.activity().favorites > 1 ? 's' : ''}` : '';
    return '';
  };

  // ---- Accueil des paramètres : recherche + les 4 zones ----
  function home() {
    const a = S.account();
    const me = a && S.get().profile ? S.creator(a.id) : null;
    v.innerHTML = `
      <div class="top">${back('#/moi')}<h1>Paramètres</h1></div>
      <form class="searchbar" id="ss" role="search"><input type="search" name="q" value="${esc(query)}" placeholder="Rechercher un réglage" aria-label="Rechercher un réglage" enterkeyhint="search"></form>
      <div id="sres"></div>
      <div id="szones">
      ${a ? `<a class="card row set-me" href="#/parametres/compte" style="margin-top:12px">
          <img src="${me ? me.avatar : avatar(a.name, '#7a6d64')}" alt="">
          <div class="grow"><b>${esc(me ? me.name : a.name)}</b><div class="small muted">${esc(a.email)}</div></div>${icon('next', { size: 18 })}</a>`
        : `<a class="card row set-me" href="#/compte" style="margin-top:12px"><span class="set-ic">${icon('user')}</span><div class="grow"><b>Créer un compte</b><div class="small muted">ou se connecter</div></div>${icon('next', { size: 18 })}</a>`}
      <div class="section set-h2"><h2>Réglages rapides</h2></div>
      <div class="card set-quick">
        <div class="sq-row sq-stack"><span class="sq-l">${icon('sun', { size: 18 })}<span>Apparence</span></span>${seg('theme', settings().theme, [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']])}</div>
        <div class="sq-row"><span class="sq-l">${icon('globe', { size: 18 })}<span>Langue</span></span>${seg('lang', lang(), langChoices().main.map((l) => [l, l.toUpperCase()]))}</div>
        <label class="sq-row sq-sw"><span class="sq-l">${icon('bell', { size: 18 })}<span>Mettre les notifications en pause</span></span>${sw('notif.pause', settings().notif?.pause)}</label>
      </div>
      ${[...new Set(ZONES.map((z) => z.group))].map((g) => `<div class="section set-h2"><h2>${g}</h2></div>
      <div class="card set-zones">
        ${ZONES.filter((z) => z.group === g).map((z) => { const s = summary(z.id); return `<a class="sz-row" href="#/parametres/${z.id}" style="--c:${ZC[z.id]}"><span class="sz-ic">${icon(z.ic, { size: 20 })}</span><span class="grow"><b>${z.title}</b><span class="sz-sub">${s || z.desc}</span></span>${icon('next', { size: 18 })}</a>`; }).join('')}
      </div>`).join('')}
      <p class="center small muted" style="margin-top:18px">Doumouni · version ${VERSION}</p>
      </div>`;
    const f = $('#ss', v);
    const results = () => {
      const words = fold(query).split(/\s+/).filter(Boolean);
      $('#szones', v).hidden = !!words.length;
      if (!words.length) { $('#sres', v).innerHTML = ''; return; }
      const found = INDEX.filter(([label, , extra]) => { const hay = fold(label) + ' ' + fold(extra) + ' ' + extra; return words.every((w) => hay.includes(w)); });
      $('#sres', v).innerHTML = found.length
        ? `<div class="card set list" style="margin-top:12px">${found.map(([label, z]) => { const Zz = ZONES.find((x) => x.id === z); return link(`href="#/parametres/${z}?f=${encodeURIComponent(label)}"`, `${label}<span class="small muted set-sub">${Zz.title}</span>`); }).join('')}</div>`
        : '<p class="small muted center" style="margin:18px 8px">Aucun réglage trouvé.</p>';
    };
    f.onsubmit = (e) => { e.preventDefault(); f.q.blur(); };
    f.q.oninput = () => { query = f.q.value.trim(); results(); };
    if (query) results();
  }

  const PAGES = {
    convert: convertPage,
    // ---- Contrôle parental ----
    parental: () => {
      if (!S.account()) return `<p class="small muted set-note">Crée un compte pour utiliser le contrôle parental.</p>`;
      const pc = S.parental();
      if (!pc.on) return `
      <div class="card set stack">
        <p style="margin:0">Pour un enfant : le parent choisit un code, puis décide si l’enfant peut commenter les recettes et avoir des conversations.</p>
        <button class="btn block" id="pcon">${icon('lock', { size: 18 })}<span>Activer le contrôle parental</span></button>
      </div>
      <p class="small muted set-note">Toutes les recettes restent accessibles : Doumouni est fait pour apprendre à cuisiner, à tout âge.</p>`;
      return `
      <div class="card set stack">
        <div class="set-today"><span class="small muted">Contrôle parental</span><b>Activé 🔒</b></div>
        <div class="set-row"><span class="grow">Autoriser les commentaires<span class="small muted set-sub">Écrire et répondre sous les recettes.</span></span>${sw('pc.comments', pc.comments !== false)}</div>
        <div class="set-row"><span class="grow">Autoriser les conversations<span class="small muted set-sub">Envoyer et recevoir des messages privés.</span></span>${sw('pc.messages', pc.messages !== false)}</div>
      </div>
      <p class="small muted set-note">Chaque changement demande le code parental.</p>
      <div class="card set list" style="margin-top:14px">${link('id="pcoff"', 'Désactiver le contrôle parental', 'danger')}</div>`;
    },

    // ---- Profil et compte ----
    compte: () => {
      const a = S.account();
      if (!a) return `<div class="card set list">${link('href="#/compte"', 'Créer un compte')}${link('href="#/compte?mode=login"', 'Se connecter')}</div>`;
      const me = S.get().profile ? S.creator(a.id) : null;
      return `
      <div class="card set-idcard">
        <img src="${me ? me.avatar : avatar(a.name, '#7a6d64')}" alt="">
        <div class="grow" style="min-width:0"><b data-notr>${esc(me ? me.name : a.name)}</b><span class="small muted" data-notr>${esc(a.email)}</span></div>
      </div>
      ${head('user', 'Mon profil')}
      <div class="card set list">
        ${link('id="profile"', S.get().profile ? 'Modifier mon profil' : 'Créer mon profil de créateur')}
        ${me ? link(`href="#/c/${esc(a.id)}"`, 'Voir ma page publique') : ''}
      </div>
      ${head('lock', 'Sécurité')}
      <div class="card set list">
        ${link('id="pw"', 'Changer le mot de passe')}
        ${link('id="logout"', 'Se déconnecter')}
      </div>
      <div class="card set list" style="margin-top:18px">
        ${link('id="delacc"', 'Supprimer mon compte', 'danger')}
      </div>`;
    },

    // ---- Confidentialité : qui voit quoi ----
    privacy: () => {
      const a = S.account();
      const p = S.privacy();
      const st = settings();
      return `
      ${a ? `${head('lock', 'Mon compte')}
      <div class="card set stack">
        <div class="set-row"><span class="grow">Compte privé<span class="small muted set-sub">Seules les personnes qui te suivent voient tes recettes. Les nouvelles personnes t’envoient une demande, que tu acceptes ou non.</span></span>${sw('priv.private', p.private)}</div>
        <div class="set-row"><span class="grow">Suggérer mon compte aux autres<span class="small muted set-sub">Ton compte peut apparaître dans « Créateurs » sur l’accueil.</span></span>${sw('priv.suggest', p.suggest !== false)}</div>
      </div>
      ${head('globe', 'Ce que les autres voient')}
      <div class="card set stack">
        <div class="set-row"><span class="grow">Favoris visibles sur mon profil<span class="small muted set-sub">Les autres voient tes recettes préférées dans l’onglet « Favoris ».</span></span>${sw('priv.publicFavs', p.publicFavs)}</div>
        <div><div class="set-l">Qui peut voir mes followers et abonnements</div>${seg('priv.showFollows', p.showFollows, [['all', 'Tout le monde'], ['followers', 'Mes followers'], ['nobody', 'Personne']])}</div>
        <div class="set-row"><span class="grow">Autoriser le partage de mes recettes<span class="small muted set-sub">Les autres peuvent envoyer tes recettes par WhatsApp, SMS, lien…</span></span>${sw('priv.allowShare', p.allowShare !== false)}</div>
        <div class="set-row"><span class="grow">Cacher ma ville<span class="small muted set-sub">Ta ville n’apparaît plus sur ta page publique.</span></span>${sw('priv.hideCity', !!p.hideCity)}</div>
        <div class="set-row"><span class="grow">Recettes cuisinées visibles<span class="small muted set-sub">Les autres voient ton carnet dans l’onglet « Cuisinées » de ta page.</span></span>${sw('priv.showCooked', p.showCooked !== false)}</div>
      </div>
      ${head('user', 'Ce que les autres voient de moi')}
      <div class="card set pv-preview">${publicPreview(a, p)}</div>`
      : `<p class="small muted set-note">Crée un compte pour choisir qui voit tes recettes.</p>`}
      ${head('heart', 'Sur cet appareil')}
      <div class="card set stack">
        <div class="set-row"><span class="grow">Verrouiller l’appli avec un code<span class="small muted set-sub">${st.pin ? 'Activé : le code est demandé à chaque ouverture.' : 'Personne ne peut ouvrir tes messages si on prend ton téléphone.'}</span></span><button class="btn ghost sm" id="pinset">${st.pin ? 'Retirer' : 'Activer'}</button></div>
        <div class="set-row"><span class="grow">Masquer le nombre de « j'aime »<span class="small muted set-sub">Sur les recettes et dans le fil, pour cet appareil.</span></span>${sw('hideLikes', st.hideLikes)}</div>
      </div>
      <div class="card set list" style="margin-top:14px">${link('href="#/confidentialite"', 'Politique de confidentialité')}</div>`;
    },

    // ---- Messages et commentaires ----
    messages: () => {
      const a = S.account();
      const p = S.privacy();
      const st = settings();
      const who = [['all', 'Tout le monde'], ['followers', 'Mes followers'], ['nobody', 'Personne']];
      return `
      ${a ? `${head('comment', 'Qui peut…')}
      <div class="card set stack">
        <div><div class="set-l">Qui peut commenter mes recettes</div>${seg('priv.reviews', p.reviews, who)}</div>
        <div><div class="set-l">Qui peut m'envoyer un message</div>${seg('priv.messages', p.messages, who)}</div>
        <div><div class="set-l">Qui peut me mentionner</div>${seg('priv.mentions', p.mentions, who)}</div>
        <div class="set-row"><span class="grow">Valider les mentions<span class="small muted set-sub">Quand quelqu’un te mentionne avec @, le lien vers ton profil n’apparaît qu’après ton accord (dans tes notifications).</span></span>${sw('priv.mentionApprove', !!p.mentionApprove)}</div>
        <div class="set-row"><span class="grow">Demandes de messages<span class="small muted set-sub">Les messages des personnes que tu ne suis pas arrivent à part, dans « Demandes », sans pastille.</span></span>${sw('priv.msgRequests', p.msgRequests)}</div>
      </div>`
      : `<p class="small muted set-note">Crée un compte pour choisir qui peut interagir avec toi.</p>`}
      ${head('block', 'Filtres')}
      <div class="card set stack">
        <div class="set-row"><span class="grow">Filtrer les commentaires blessants<span class="small muted set-sub">Les insultes et les mots grossiers sont masqués sous les recettes.</span></span>${sw('commentFilter', st.commentFilter)}</div>
        <div><div class="set-l">Mots à masquer</div><input class="in" data-text="muteWords" maxlength="300" value="${esc(st.muteWords || '')}" placeholder="Ex. : spoiler, régime, pub"><p class="small muted" style="margin:6px 0 0">Sépare les mots par des virgules. Les commentaires qui les contiennent sont cachés pour toi.</p></div>
      </div>`;
    },

    // ---- Comptes bloqués ----
    blocked: () => {
      const blocked = S.blocked().map(S.creator).filter(Boolean);
      return `
      <div class="card set list">
        ${blocked.length ? blocked.map((c) => `<div class="set-row set-pad"><img src="${c.avatar}" alt="" class="set-av"><span class="grow"><b>${esc(c.name)}</b></span><button class="btn ghost sm" data-unblock="${esc(c.id)}">Débloquer</button></div>`).join('')
          : '<p class="small muted set-pad" style="margin:0;padding-top:12px;padding-bottom:12px">Aucun compte bloqué. Pour bloquer quelqu’un, va sur sa page et touche « Bloquer ».</p>'}
      </div>
      <p class="small muted set-note">Un compte bloqué ne te voit plus et ses recettes disparaissent pour toi.</p>
      ${head('lock', 'Comptes restreints')}
      <div class="card set list">
        ${S.restrictedList().map(S.personOf).filter(Boolean).map((c) => `<div class="set-row set-pad">${c.avatar ? `<img src="${c.avatar}" alt="" class="set-av">` : ''}<span class="grow"><b data-notr>${esc(c.name)}</b></span><button class="btn ghost sm" data-unrestrict="${esc(c.id)}">Ne plus restreindre</button></div>`).join('')
          || '<p class="small muted set-pad" style="margin:0;padding-top:12px;padding-bottom:12px">Aucun compte restreint. Va sur la page d’un compte et touche « Restreindre » : il ne le saura pas, et ses commentaires ne seront visibles que par lui.</p>'}
      </div>`;
    },

    // ---- Régimes et allergies ----
    food: () => {
      const st = settings();
      const diets = S.diet();
      const allergies = S.allergies();
      return `
      ${head('leaf', 'Régimes')}
      <div class="card set"><div class="chips wrap">${DIETS.map((d) => `<button class="chip ${diets.includes(d.id) ? 'on' : ''}" data-diet="${d.id}">${d.icon} ${d.label}</button>`).join('')}</div></div>
      ${head('block', 'Allergies à éviter')}
      <div class="card set"><div class="chips wrap">${ALLERGENS.map((x) => `<button class="chip ${allergies.includes(x.id) ? 'on' : ''}" data-allergy="${x.id}">${x.label}</button>`).join('')}</div></div>
      ${head('cup', 'Boissons')}
      <div class="card set stack">
        <div class="set-row"><span class="grow">Mode restreint<span class="small muted set-sub">Masque les recettes qui contiennent de l’alcool (vin, bière, rhum…). Pratique pour les enfants ou si tu n’en bois pas.</span></span>${sw('restricted', st.restricted)}</div>
      </div>
      <p class="small muted set-note">Les recettes qui ne te conviennent pas sont masquées partout. En cas d’allergie, vérifie toujours les étiquettes.</p>`;
    },

    // ---- Apparence et langue ----
    display: () => {
      const st = settings();
      return `
      ${head('globe', 'Langue')}
      <div class="card set stack">${seg('lang', lang(), langChoices().main.map((l) => [l, LANGS[l]]))}
        ${langChoices().others.length ? `<div><div class="set-l">Autres langues</div>${seg('lang', lang(), langChoices().others.map((l) => [l, LANGS[l]]))}</div>` : ''}</div>
      ${head('sun', 'Apparence')}
      <div class="card set stack">
        <div><div class="set-l">Thème</div>${seg('theme', st.theme, [['light', 'Clair'], ['dark', 'Sombre'], ['auto', 'Automatique']])}</div>
        <div><div class="set-l">Taille du texte</div>${seg('text', st.text, [['normal', 'Normale'], ['large', 'Grande'], ['xl', 'Très grande']])}
          <p class="small muted" style="margin:8px 0 0">Aperçu : « Faites fondre le beurre à feu doux. »</p></div>
        <div class="set-row"><span class="grow">Réduire les animations</span>${sw('calm', st.calm)}</div>
      </div>`;
    },

    // ---- Vidéos ----
    videos: () => {
      const st = settings();
      return `
      <div class="card set stack">
        <div><div class="set-l">Lecture automatique des vidéos</div>${seg('autoplay', st.autoplay, [['always', 'Toujours'], ['wifi', 'Wi-Fi seulement'], ['never', 'Jamais']])}</div>
        <div class="set-row"><span class="grow">Son activé par défaut</span>${sw('sound', st.sound)}</div>
      </div>
      <p class="small muted set-note">« Wi-Fi seulement » économise tes données mobiles.</p>`;
    },

    // ---- Mes données : activité, historique, téléphone ----
    data: () => {
      const act = S.activity();
      const hist = S.history().slice(0, 8);
      return `
      ${head('heart', 'Ton activité')}
      <div class="card set">
        <div class="set-today" style="margin-bottom:12px"><span class="small muted">Aujourd’hui sur Doumouni</span><b>${screenToday().min} min</b></div>
        <div class="act-grid">
          ${[[act.favorites, 'favoris'], [act.follows, 'suivis'], [act.recipes, 'recettes publiées'], [act.reviews, 'avis donnés'], [act.tokensSpent, 'jetons dépensés'], [act.viewed, 'recettes vues']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}
        </div>
      </div>
      ${head('play', 'Vues récemment')}
      <div class="card set list">
        ${hist.length ? hist.map((h) => { const r = S.recipe(h.id); return `<a class="set-row set-pad hist" href="#/r/${esc(r.id)}"><img src="${S.src(r.photo)}" alt=""><span class="grow"><b>${esc(r.title)}</b><span class="small muted set-sub">${new Date(h.at).toLocaleDateString(loc())} · ⏱ ${fmtTime(r.time)}</span></span></a>`; }).join('')
          + '<button class="set-link" id="clearhist"><span class="grow">Effacer l’historique</span></button>'
          : '<p class="small muted set-pad" style="margin:0;padding-top:12px;padding-bottom:12px">Les recettes que tu ouvres apparaîtront ici.</p>'}
        <div class="set-row set-pad"><span class="grow">Effacer automatiquement après 30 jours</span>${sw('histAuto', !!settings().histAuto)}</div>
      </div>
      ${head('disk', "Données de l'appareil")}
      <div class="card set stack">
        <div id="usage" class="small"><span class="sk sk-line"></span></div>
        <button class="btn ghost block" id="export">${icon('share', { size: 18 })}<span>Télécharger mes données</span></button>
        <button class="btn ghost block" id="cache">Vider le cache</button>
        <button class="btn ghost block danger-txt" id="reset">Tout effacer sur cet appareil</button>
      </div>`;
    },

    // ---- Notifications  ----
    notifications: () => {
      const n = settings().notif;
      const SUB = {
        follows: 'Quand quelqu’un commence à te suivre.',
        reviews: 'Commentaires sur tes recettes, réponses et @mentions.',
        recipes: 'Quand un créateur que tu suis publie.',
        tokens: 'Quand quelqu’un t’offre des jetons.',
        messages: 'Pastille sur la bulle des messages.',
      };
      const LABEL = { follows: 'Nouveaux followers', reviews: 'Commentaires, réponses et mentions', recipes: 'Nouvelles recettes des créateurs suivis', tokens: 'Jetons reçus', messages: 'Messages privés' };
      return `
      <div class="card set stack">
        <div class="set-row"><span class="grow">Tout mettre en pause<span class="small muted set-sub">Plus de pastille sur la cloche ni sur les messages. Rien n’est perdu : tout réapparaît quand tu réactives.</span></span>${sw('notif.pause', n.pause)}</div>
      </div>
      ${head('bell', 'Ce que je veux voir')}
      <div class="card set stack ${n.pause ? 'set-off' : ''}">
        ${KINDS.map((k) => `<div class="set-row"><span class="grow">${LABEL[k.id]}<span class="small muted set-sub">${SUB[k.id]}</span></span>${sw('notif.' + k.id, n[k.id] !== false)}</div>`).join('')}
      </div>
      ${head('phone', 'Sur le téléphone')}
      <div class="card set stack">
        <div class="set-row"><span class="grow">Notifications du téléphone${soon}<span class="small muted set-sub">Être prévenu·e même appli fermée. Arrive avec le serveur ; pour l’instant, tout s’affiche dans l’appli.</span></span></div>
      </div>
      ${S.loggedIn() ? `<div class="card set list" style="margin-top:14px">
        ${link('href="#/notifs"', 'Voir mes notifications')}
        ${link('id="clearnotifs"', 'Effacer toutes les notifications', 'danger')}
      </div>` : ''}`;
    },

    // ---- Statistiques : simple, gros chiffres, la tendance de la semaine, la meilleure recette ----
    stats: () => {
      if (!S.account()) return `<div class="empty"><div class="big">${icon('star', { size: 38 })}</div><p>Connecte-toi pour voir tes statistiques.</p><a class="btn" href="#/compte">Se connecter</a></div>`;
      const st = S.creatorStats();
      const T = st.totals;
      const trend = (now, before) => (now > before ? `<span class="stx up">▲ ${now - before}</span>` : now < before ? `<span class="stx down">▼ ${before - now}</span>` : '<span class="stx">=</span>');
      const tile = (ic, n, label, extra = '') => `<div class="st-tile"><span class="st-ic">${icon(ic, { size: 20 })}</span><b>${n}</b><span>${label}</span>${extra}</div>`;
      const best = st.rows[0];
      return `
      <p class="small muted st-note">Chiffres de ce téléphone pour l’instant. Les vrais chiffres de tous les utilisateurs arriveront avec le serveur.</p>
      <div class="st-grid">
        ${tile('user', T.followers, 'followers')}
        ${tile('heart', T.likes, 'j’aime')}
        ${tile('comment', T.comments, 'commentaires')}
        ${tile('coin', T.tokens, 'jetons reçus')}
      </div>
      ${head('play', 'Cette semaine')}
      <div class="card set list">
        <div class="set-row set-pad"><span class="grow">Nouveaux followers</span><b>${st.week.followers}</b>${trend(st.week.followers, st.prev.followers)}</div>
        <div class="set-row set-pad"><span class="grow">Jetons reçus</span><b>${st.week.tips}</b>${trend(st.week.tips, st.prev.tips)}</div>
        <div class="set-row set-pad"><span class="grow">Commentaires</span><b>${st.week.comments}</b>${trend(st.week.comments, st.prev.comments)}</div>
        <div class="set-row set-pad"><span class="grow">Personnes qui t’ont écrit</span><b>${st.week.messages}</b>${trend(st.week.messages, st.prev.messages)}</div>
      </div>
      <p class="small muted" style="margin:6px 2px 0">▲ ▼ : comparé à la semaine d’avant.</p>
      ${st.rows.length ? `${head('star', 'Ta meilleure recette')}
        <a class="card st-best" href="#/r/${esc(best.r.id)}"><img src="${S.src(best.r.photo)}" alt="" loading="lazy"><div class="grow"><b data-notr>${esc(best.r.title)}</b>
          <span class="small muted">♥ ${best.likes} · ${icon('comment', { size: 13 })} ${best.comments} · ↗ ${best.shares}${best.reviews ? ` · ★ ${best.rating.toFixed(1).replace('.', ',')}` : ''}</span></div>${icon('next', { size: 18 })}</a>
`
      : `<div class="card st-empty"><b>Pas encore de recette publiée</b><p class="small muted">Publie ta première recette pour voir combien de personnes l’aiment, la commentent et la partagent.</p><a class="btn block" href="#/publier">Publier une recette</a></div>`}`;
    },

    // ---- Assistance et informations ----
    aide: () => `
      ${head('info', 'Assistance')}
      <div class="card set list">
        ${link('href="#/aide"', 'Centre d\'aide<span class="small muted set-sub">Questions fréquentes, avec une recherche</span>')}
        ${link('id="contact"', 'Nous contacter<span class="small muted set-sub">Par courriel</span>')}
        ${link('id="invite"', 'Inviter mes amis<span class="small muted set-sub">Partager Doumouni</span>')}
        ${link('href="#/apropos"', 'À propos de Doumouni<span class="small muted set-sub">Notre histoire</span>')}
        ${link('id="report"', 'Signaler un problème')}
        ${link('id="hints"', 'Revoir les astuces et l’accueil')}
        ${link('id="demo"', 'Mode démonstration<span class="small muted set-sub">Comptes fictifs pour essayer : abonnés, demandes, messages</span>')}
      </div>
      ${head('info', 'Informations')}
      <div class="card set list">
        <div class="set-who small muted">Doumouni · version ${VERSION} · paiements simulés (aucun argent encaissé)</div>
        <details class="set-details"><summary>Règles de publication</summary>
          <ul class="small">
            <li>Chaque ingrédient a une quantité précise et une unité (g, ml, c. à soupe…).</li>
            <li>De 2 à 30 étapes : le cuisinier choisit combien. Chacune est expliquée en détail (gestes, durée, feu ou température).</li>
            <li>Le plat fini a une photo claire. Les photos des étapes sont facultatives, mais elles aident beaucoup.</li>
            <li>Une recette incomplète ne peut pas être publiée.</li>
          </ul></details>
        ${link('href="#/regles"', 'Règles de la communauté')}
        ${link('href="#/conditions"', "Conditions d'utilisation")}
        ${link('href="#/confidentialite"', 'Confidentialité')}
        ${link('href="#/marques"', 'Espace marques')}
      </div>`,
  };

  async function usage() {
    const m = await S.mediaStats();
    let total = '';
    try { const e = await navigator.storage?.estimate?.(); if (e?.usage) total = mo(e.usage); } catch { /* */ }
    const box = $('#usage', v);
    if (!box) return;
    box.innerHTML = `<div class="set-row"><span class="grow">Photos</span><b>${m.photos.n} · ${mo(m.photos.bytes)}</b></div>
      <div class="set-row"><span class="grow">Vidéos</span><b>${m.videos.n} · ${mo(m.videos.bytes)}</b></div>
      ${total ? `<div class="set-row muted"><span class="grow">Total utilisé par l'application</span><span>${total}</span></div>` : ''}`;
  }

  v.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const sg = b.closest('[data-seg]');
    if (sg && b.dataset.v) {
      const key = sg.dataset.seg;
      if (key === 'lang') { if (b.dataset.v !== lang()) setLang(b.dataset.v); return; }
      if (key.startsWith('priv.')) S.setPrivacy(key.slice(5), b.dataset.v); else setSetting(key, b.dataset.v);
      draw();
      return;
    }
    if (b.dataset.diet) { S.toggleDiet(b.dataset.diet); draw(); return; }
    if (b.dataset.allergy) { S.toggleAllergy(b.dataset.allergy); draw(); return; }
    if (b.dataset.unrestrict) { S.toggleRestrict(b.dataset.unrestrict); toast(t('Ce compte n’est plus restreint')); draw(); return; }
    if (b.id === 'contact') { contactSheet(); return; }
    if (b.id === 'invite') { inviteFriends(); return; }
    if (b.id === 'pinset') { pinSheet(() => draw()); return; }
    if (b.id === 'pcon') { parentalSetup(() => draw()); return; }
    if (b.id === 'pcoff') { askParentPin(() => { S.setParental({ on: false }); toast(t('Contrôle parental désactivé')); draw(); }); return; }
    if (b.dataset.unblock) { S.toggleBlock(b.dataset.unblock); toast('Compte débloqué'); draw(); return; }
    if (b.id === 'profile') profileSheet(() => draw());
    else if (b.id === 'pw') passwordSheet();
    else if (b.id === 'logout') { S.logOut(); toast('Tu es déconnecté·e'); draw(); }
    else if (b.id === 'delacc') deleteSheet();
    else if (b.id === 'clearhist') { S.clearHistory(); draw(); }
    else if (b.id === 'report') reportSheet();
    else if (b.id === 'demo') demoSheet();
    else if (b.id === 'export') downloadMyData();
    else if (b.id === 'clearnotifs') {
      modal(`<h2>Effacer toutes les notifications ?</h2><p class="muted">Elles disparaîtront de ta liste. Tes messages, eux, restent dans « Messages ».</p>
        <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">Effacer</button></div>`);
      $('#ok').onclick = () => { S.clearNotifications(); closeModal(); toast('Notifications effacées'); };
    } else if (b.id === 'cache') {
      try { for (const k of await caches.keys()) await caches.delete(k); } catch { /* */ }
      toast('Cache vidé : l’application se remettra à jour au prochain lancement');
    } else if (b.id === 'hints') replayHints();
    else if (b.id === 'reset') {
      modal(`<h2>Tout effacer ?</h2><p class="muted">Tout ce qui est sur cet appareil sera supprimé : comptes, recettes, photos, jetons… C’est définitif.</p>
        <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">Effacer</button></div>`);
      $('#ok').onclick = () => { S.resetAll(); location.hash = '#/'; location.reload(); };
    }
  });
  v.addEventListener('change', (e) => {
    if (e.target.dataset.text) { setSetting(e.target.dataset.text, e.target.value.slice(0, 300)); toast(t('Enregistré ✓')); return; }
    const k = e.target.dataset.sw;
    if (!k) return;
    if (k.startsWith('notif.')) {
      setSetting('notif', { ...settings().notif, [k.slice(6)]: e.target.checked });
      if (k === 'notif.pause') { toast(e.target.checked ? 'Notifications en pause' : 'Notifications réactivées'); draw(); }
    }
    else if (k.startsWith('pc.')) {
      const want = e.target.checked;
      e.target.checked = !want; // on attend le code
      askParentPin(() => { S.setParental({ [k.slice(3)]: want }); toast(t('Enregistré ✓')); draw(); });
    }
    else if (k.startsWith('priv.')) { S.setPrivacy(k.slice(5), e.target.checked); if (k === 'priv.private') toast(e.target.checked ? 'Compte privé : seules les personnes qui te suivent voient tes recettes' : 'Compte public'); }
    else { setSetting(k, e.target.checked); if (k === 'histAuto' && e.target.checked) { S.pruneHistory(30); draw(); } }
  });

  function passwordSheet() {
    const m = modal(`<h2>Changer le mot de passe</h2>
      <form id="pwf" class="stack" style="margin-top:12px" novalidate>
        <div class="field"><label for="po">Mot de passe actuel</label><input class="in" id="po" name="old" type="password" autocomplete="current-password" required></div>
        <div class="field"><label for="pn2">Nouveau mot de passe</label><input class="in" id="pn2" name="nw" type="password" autocomplete="new-password" minlength="8" required><span class="hint">8 caractères au moins.</span></div>
        <div class="errmsg" id="pwerr" role="alert"></div>
        <div class="two"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn" id="pwok">Enregistrer</button></div>
      </form>`);
    $('#pwf', m).onsubmit = async (ev) => {
      ev.preventDefault();
      $('#pwok', m).disabled = true;
      const res = await S.changePassword(ev.target.old.value, ev.target.nw.value);
      $('#pwok', m).disabled = false;
      if (res.error) { $('#pwerr', m).textContent = res.error; return; }
      closeModal();
      toast('Mot de passe changé ✓');
    };
  }

  function deleteSheet() {
    const n = S.meId() ? S.recipesBy(S.meId()).length : 0;
    modal(`<h2>Supprimer ton compte ?</h2>
      <p class="muted">Ton compte, ton profil, tes favoris, tes jetons, tes avis${n ? ` et tes ${n} recette${n > 1 ? 's' : ''} publiée${n > 1 ? 's' : ''}` : ''} seront effacés de cet appareil. C'est définitif.</p>
      <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">Supprimer</button></div>`);
    $('#ok').onclick = () => { S.deleteAccount(); closeModal(); toast('Compte supprimé'); go('#/'); rerender(); };
  }

  draw();
  if (Z && params.f) requestAnimationFrame(() => focus(decodeURIComponent(params.f)));
  if (Z && params.demo) requestAnimationFrame(demoSheet);
}

/** Mode démonstration : comptes fictifs sur ce téléphone, et boutons pour simuler ce qu'ils font. */
function demoSheet() {
  if (!S.loggedIn()) { toast('Connecte-toi d’abord à ton compte'); go('#/compte'); return; }
  const draw = () => {
    const n = S.demoAccounts().length;
    // Déjà dans un compte fictif : on propose seulement de revenir à son compte
    if (S.inDemo()) {
      const m = modal(`<h2>Mode démonstration</h2>
        <p class="muted">Tu es dans le compte fictif de <b data-notr>${esc(S.account().name)}</b>. Suis ton vrai compte, écris-lui ou envoie-lui une demande, puis reviens voir.</p>
        ${S.demoReturnId() ? `<div class="demo-grid" style="margin:12px 0">
          <button class="demo-b" id="demofol">${icon('user', { size: 22 })}<span>${S.isFollowing(S.demoReturnId()) ? 'Ne plus suivre' : S.followRequested(S.demoReturnId()) ? 'Annuler la demande' : 'Suivre'} <span data-notr>${esc(S.demoReturnName())}</span></span></button>
          <button class="demo-b" id="demomsg">${icon('comment', { size: 22 })}<span>Écrire à <span data-notr>${esc(S.demoReturnName())}</span></span></button>
        </div>` : ''}
        <button class="btn block" id="demoback">Revenir à mon compte</button>
        <button class="btn ghost block" data-close style="margin-top:8px">Fermer</button>`);
      $('#demoback', m).onclick = () => { S.leaveDemo(); closeModal(); location.hash = '#/moi'; location.reload(); };
      const fol = $('#demofol', m);
      if (fol) fol.onclick = () => { const r = S.toggleFollow(S.demoReturnId()); toast(r === 'requested' ? t('Compte privé : demande envoyée') : r ? t('Tu le suis maintenant') : t('C’est annulé')); draw(); };
      const msg = $('#demomsg', m);
      if (msg) msg.onclick = () => { closeModal(); location.hash = '#/messages/' + S.demoReturnId(); };
      return;
    }
    const m = modal(`<h2>Mode démonstration</h2>
      <p class="small muted" style="margin:4px 0 12px">Des comptes fictifs, seulement sur ce téléphone, pour voir comment l’appli réagit. Touche un bouton, puis regarde la cloche, Messages ou tes followers.</p>
      ${n ? `<p class="small" style="margin:0 0 10px"><b>${n} comptes fictifs</b> : ${S.demoAccounts().map((a) => esc(a.name)).join(', ')}</p>` : ''}
      <div class="demo-grid">
        <button class="demo-b" data-dev="follow">${icon('user', { size: 22 })}<span>Nouveau follower</span></button>
        <button class="demo-b" data-dev="request">${icon('lock', { size: 22 })}<span>Demande de suivi</span></button>
        <button class="demo-b" data-dev="message">${icon('comment', { size: 22 })}<span>Nouveau message</span></button>
        <button class="demo-b" data-dev="tip">${icon('coin', { size: 22 })}<span>Jetons reçus</span></button>
      </div>
      ${n ? `<h3 class="demo-h">Essayer avec un compte fictif</h3>
        <p class="small muted" style="margin:0 0 8px">Entre dans son compte pour suivre le tien, t’écrire ou t’envoyer une demande. Un bandeau te permet de revenir.</p>
        <div class="demo-acc">${S.demoAccounts().map((a) => `<button class="chip" data-enter="${esc(a.id)}" data-notr>${esc(a.name)}</button>`).join('')}</div>
        <button class="btn ghost block danger-txt" id="demorm" style="margin-top:14px">Retirer les comptes fictifs</button>` : '<button class="btn soft block" id="demoadd" style="margin-top:14px">Créer les 5 comptes fictifs</button>'}
      <button class="btn ghost block" data-close style="margin-top:8px">Fermer</button>`);
    m.querySelectorAll('[data-dev]').forEach((b) => (b.onclick = () => {
      const who = S.demoEvent(b.dataset.dev);
      const what = { follow: 'te suit maintenant', request: 'veut te suivre', message: 't’a écrit', tip: 't’a offert des jetons' }[b.dataset.dev];
      const inReq = b.dataset.dev === 'message' && S.isMsgRequest(S.notifications()[0]?.from);
      toast(who ? `${who} ${t(what)}${inReq ? ` ${t('(dans « Demandes de messages »)')}` : ''}` : t('Tous les comptes fictifs te suivent déjà'));
      document.dispatchEvent(new Event('doumouni:badges'));
      draw();
    }));
    m.querySelectorAll('[data-enter]').forEach((b) => (b.onclick = () => { S.enterDemo(b.dataset.enter); closeModal(); location.hash = '#/'; location.reload(); }));
    const add = $('#demoadd', m); if (add) add.onclick = () => { S.seedDemo(); toast('5 comptes fictifs créés'); draw(); };
    const rm = $('#demorm', m); if (rm) rm.onclick = () => { S.removeDemo(); toast('Comptes fictifs retirés'); draw(); };
  };
  draw();
}

/** Télécharge un fichier avec tout ce que l'appareil garde sur moi (sans le mot de passe). */
export function downloadMyData() {
  const blob = new Blob([JSON.stringify(S.myData(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `doumouni-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Tes données sont téléchargées (fichier .json)');
}

// ---- Conditions d'utilisation (Nouveau-Brunswick, Canada) et Confidentialité --------
// Modèle rédigé simplement : à faire relire par un avocat du Nouveau-Brunswick avant le lancement public.
const TERMS = {
  fr: { title: "Conditions d'utilisation", date: 'Dernière mise à jour : 4 décembre 2026', note: 'Modèle à faire relire par un avocat avant le lancement public.', s: [
    ['1. Qui nous sommes', 'Doumouni est une application de recettes de cuisine exploitée depuis le Nouveau-Brunswick, au Canada. En créant un compte ou en utilisant l’application, tu acceptes ces conditions. Si tu ne les acceptes pas, n’utilise pas Doumouni.'],
    ['2. Âge et contrôle parental', 'Doumouni est ouvert à tous les âges, pour apprendre à cuisiner. Pour un enfant de moins de 13 ans, un parent ou tuteur crée le compte ou donne son accord, et choisit un code de contrôle parental : il décide si l’enfant peut commenter et avoir des conversations. Avant 18 ans (âge de la majorité au Nouveau-Brunswick), l’accord d’un parent est aussi nécessaire pour acheter des jetons.'],
    ['3. Ton compte', 'Tu donnes des informations exactes, tu gardes ton mot de passe pour toi et tu nous préviens si quelqu’un utilise ton compte. Tu es responsable de ce qui est publié depuis ton compte. Tu peux supprimer ton compte à tout moment dans Paramètres.'],
    ['4. Ce que tu publies', 'Tu restes propriétaire de tes recettes, photos et vidéos. Tu nous donnes seulement le droit, gratuit et mondial, de les afficher, les adapter au format de l’application et les faire découvrir dans Doumouni (fil, recherche, partage) tant qu’elles sont en ligne. Ce droit s’arrête quand tu les supprimes, sauf pour les copies déjà partagées par d’autres.'],
    ['5. Règles à respecter', 'Publie seulement ce qui t’appartient ou ce que tu as le droit d’utiliser. Interdit : copier la recette, la photo ou la vidéo d’un autre sans permission, les insultes, le harcèlement, la haine, la nudité, la violence, les arnaques, la publicité non demandée et tout contenu illégal au Canada. Une recette doit donner des quantités précises et des étapes vraies.'],
    ['6. Notes et commentaires', 'Les notes portent sur la recette et le plat, jamais sur la personne. Les commentaires restent respectueux. Tu peux bloquer un compte, régler qui peut t’écrire et signaler un contenu à tout moment.'],
    ['7. Santé, allergies et sécurité', 'Les recettes sont partagées par des membres : elles ne remplacent pas l’avis d’un professionnel de la santé. Les régimes et allergènes sont indiqués à titre d’aide d’après les ingrédients ; vérifie toujours les étiquettes et demande au restaurant en cas d’allergie. Respecte les règles d’hygiène et de cuisson. Tu cuisines sous ta propre responsabilité.'],
    ['8. Restaurants et marques', 'Les plats de restaurants et les contenus payés par une marque sont signalés par « Sponsorisé ». Une marque ne peut jamais changer les quantités d’une recette. Les publicités sont séparées des recettes et clairement indiquées. Les restaurants et les cuisiniers « Cuisine maison » peuvent présenter leurs plats à vendre : Doumouni n’est qu’une vitrine. La commande, le paiement et la livraison se font directement entre eux et l’acheteur, sans Doumouni. Chaque vendeur est seul responsable de l’hygiène, des allergènes, de ses prix et des permis exigés dans sa province.'],
    ['9. Recettes gratuites et jetons', 'Toutes les recettes sont gratuites. Les jetons servent seulement à soutenir les créateurs : ils n’ont pas de valeur en argent hors de Doumouni, ne sont pas remboursables (sauf si la loi l’exige) et ne peuvent pas être revendus. Les prix sont affichés en dollars canadiens, taxes applicables en plus (TVH au Nouveau-Brunswick). Dans la version actuelle, les jetons sont simulés et aucun argent n’est encaissé.'],
    ['10. Retrait de contenu et suspension', 'Nous pouvons retirer un contenu ou suspendre un compte qui ne respecte pas ces règles ou la loi. Si c’est possible, nous te dirons pourquoi et tu pourras nous répondre.'],
    ['11. Droits d’auteur', 'Si tu penses qu’un contenu copie ton travail, signale-le dans l’application (Paramètres → Assistance → Signaler un problème) avec le lien du contenu et la preuve que tu en es l’auteur. Nous suivons la Loi sur le droit d’auteur du Canada.'],
    ['12. Le service tel quel', 'Nous faisons de notre mieux pour que Doumouni marche bien, mais l’application est fournie telle quelle : elle peut avoir des erreurs ou être interrompue. Dans les limites permises par la loi, nous ne sommes pas responsables des dommages indirects liés à son utilisation. Rien dans ces conditions ne retire les droits que la loi te garantit comme consommateur.'],
    ['13. Changements', 'Nous pouvons modifier ces conditions. Si un changement est important, nous te prévenons dans l’application avant qu’il s’applique. Continuer à utiliser Doumouni après ce délai veut dire que tu l’acceptes.'],
    ['14. Loi applicable', 'Ces conditions sont régies par les lois du Nouveau-Brunswick et les lois fédérales du Canada qui s’y appliquent. En cas de désaccord, on essaie d’abord de s’entendre à l’amiable ; sinon, les tribunaux du Nouveau-Brunswick sont compétents, sauf si la loi de ta province te donne le droit d’aller devant les tiens.'],
    ['15. Nous joindre', 'Pour une question, une plainte ou une demande : Paramètres → Assistance → Signaler un problème. Nous répondons dès que possible.'],
  ] },
  en: { title: 'Terms of use', date: 'Last updated: December 4, 2026', note: 'Template to be reviewed by a lawyer before the public launch.', s: [
    ['1. Who we are', 'Doumouni is a recipe app operated from New Brunswick, Canada. By creating an account or using the app, you accept these terms. If you do not accept them, do not use Doumouni.'],
    ['2. Age and parental control', 'Doumouni is open to all ages, to learn how to cook. For a child under 13, a parent or guardian creates the account or gives consent, and chooses a parental control code: they decide whether the child can comment and have conversations. Under 18 (the age of majority in New Brunswick), a parent’s consent is also needed to buy tokens.'],
    ['3. Your account', 'Give accurate information, keep your password to yourself and tell us if someone uses your account. You are responsible for what is posted from your account. You can delete your account at any time in Settings.'],
    ['4. What you post', 'You keep ownership of your recipes, photos and videos. You only give us a free, worldwide right to display them, adapt them to the app’s format and help people discover them in Doumouni (feed, search, sharing) while they are online. This right ends when you delete them, except for copies already shared by others.'],
    ['5. Rules', 'Only post what belongs to you or what you have the right to use. Not allowed: copying someone else’s recipe, photo or video without permission, insults, harassment, hate, nudity, violence, scams, unsolicited advertising and anything illegal in Canada. A recipe must give exact quantities and real steps.'],
    ['6. Ratings and comments', 'Ratings are about the recipe and the dish, never about the person. Comments stay respectful. You can block an account, choose who can message you and report content at any time.'],
    ['7. Health, allergies and safety', 'Recipes are shared by members: they do not replace advice from a health professional. Diets and allergens are shown as a guide based on the ingredients; always check labels and ask the restaurant if you have an allergy. Follow hygiene and cooking rules. You cook at your own risk.'],
    ['8. Restaurants and brands', 'Restaurant dishes and content paid for by a brand are marked “Sponsored”. A brand can never change a recipe’s quantities. Ads are kept separate from recipes and clearly marked. Restaurants and “Home cooking” cooks can show dishes for sale: Doumouni is only a showcase. Ordering, payment and delivery happen directly between them and the buyer, without Doumouni. Each seller is solely responsible for hygiene, allergens, prices and the permits required in their province.'],
    ['9. Free recipes and tokens', 'All recipes are free. Tokens are only used to support creators: they have no cash value outside Doumouni, are not refundable (unless the law requires it) and cannot be resold. Prices are shown in Canadian dollars, plus applicable taxes (HST in New Brunswick). In the current version, tokens are simulated and no money is collected.'],
    ['10. Content removal and suspension', 'We may remove content or suspend an account that breaks these rules or the law. When possible, we will tell you why and you can reply.'],
    ['11. Copyright', 'If you think content copies your work, report it in the app (Settings → Support → Report a problem) with the link to the content and proof that you are the author. We follow Canada’s Copyright Act.'],
    ['12. The service as is', 'We do our best for Doumouni to work well, but the app is provided as is: it may have errors or be interrupted. To the extent permitted by law, we are not liable for indirect damages linked to its use. Nothing in these terms removes the rights the law guarantees you as a consumer.'],
    ['13. Changes', 'We may change these terms. If a change is important, we will let you know in the app before it applies. Continuing to use Doumouni after that means you accept it.'],
    ['14. Governing law', 'These terms are governed by the laws of New Brunswick and the federal laws of Canada that apply there. If there is a disagreement, we first try to settle it amicably; otherwise the courts of New Brunswick have jurisdiction, unless the law of your province gives you the right to go before your own courts.'],
    ['15. Contact us', 'For a question, a complaint or a request: Settings → Support → Report a problem. We answer as soon as possible.'],
  ] },
  es: { title: 'Condiciones de uso', date: 'Última actualización: 4 de diciembre de 2026', note: 'Modelo que debe revisar un abogado antes del lanzamiento público.', s: [
    ['1. Quiénes somos', 'Doumouni es una aplicación de recetas gestionada desde Nuevo Brunswick, Canadá. Al crear una cuenta o usar la aplicación, aceptas estas condiciones. Si no las aceptas, no uses Doumouni.'],
    ['2. Edad y control parental', 'Doumouni está abierto a todas las edades, para aprender a cocinar. Para un menor de 13 años, un padre, madre o tutor crea la cuenta o da su consentimiento, y elige un código de control parental: decide si el menor puede comentar y tener conversaciones. Antes de los 18 años (la mayoría de edad en Nuevo Brunswick), también hace falta el consentimiento de un padre para comprar fichas.'],
    ['3. Tu cuenta', 'Da información correcta, guarda tu contraseña para ti y avísanos si alguien usa tu cuenta. Eres responsable de lo que se publica desde tu cuenta. Puedes eliminar tu cuenta en cualquier momento en Ajustes.'],
    ['4. Lo que publicas', 'Sigues siendo propietario de tus recetas, fotos y vídeos. Solo nos das el derecho, gratuito y mundial, de mostrarlos, adaptarlos al formato de la aplicación y darlos a conocer en Doumouni (feed, búsqueda, compartir) mientras estén publicados. Este derecho termina cuando los eliminas, salvo las copias ya compartidas por otros.'],
    ['5. Normas', 'Publica solo lo que es tuyo o lo que tienes derecho a usar. Prohibido: copiar la receta, la foto o el vídeo de otra persona sin permiso, los insultos, el acoso, el odio, la desnudez, la violencia, las estafas, la publicidad no solicitada y todo contenido ilegal en Canadá. Una receta debe dar cantidades precisas y pasos reales.'],
    ['6. Notas y comentarios', 'Las notas valoran la receta y el plato, nunca a la persona. Los comentarios deben ser respetuosos. Puedes bloquear una cuenta, elegir quién puede escribirte e informar de un contenido en cualquier momento.'],
    ['7. Salud, alergias y seguridad', 'Las recetas las comparten los miembros: no sustituyen el consejo de un profesional de la salud. Las dietas y alérgenos se indican como ayuda a partir de los ingredientes; revisa siempre las etiquetas y pregunta en el restaurante si tienes alergias. Respeta las normas de higiene y cocción. Cocinas bajo tu propia responsabilidad.'],
    ['8. Restaurantes y marcas', 'Los platos de restaurantes y los contenidos pagados por una marca se indican con «Patrocinado». Una marca nunca puede cambiar las cantidades de una receta. Los anuncios están separados de las recetas y claramente indicados. Los restaurantes y los cocineros de «Cocina casera» pueden mostrar platos a la venta: Doumouni es solo un escaparate. El pedido, el pago y la entrega se hacen directamente entre ellos y el comprador, sin Doumouni. Cada vendedor es el único responsable de la higiene, los alérgenos, sus precios y los permisos exigidos en su provincia.'],
    ['9. Recetas gratis y fichas', 'Todas las recetas son gratis. Las fichas solo sirven para apoyar a los creadores: no tienen valor en dinero fuera de Doumouni, no son reembolsables (salvo que la ley lo exija) y no se pueden revender. Los precios se muestran en dólares canadienses, más los impuestos aplicables (HST en Nuevo Brunswick). En la versión actual, las fichas son simuladas y no se cobra dinero.'],
    ['10. Retirada de contenido y suspensión', 'Podemos retirar un contenido o suspender una cuenta que no respete estas normas o la ley. Cuando sea posible, te diremos por qué y podrás responder.'],
    ['11. Derechos de autor', 'Si crees que un contenido copia tu trabajo, infórmalo en la aplicación (Ajustes → Ayuda → Informar de un problema) con el enlace del contenido y la prueba de que eres el autor. Seguimos la Ley de derechos de autor de Canadá.'],
    ['12. El servicio tal cual', 'Hacemos lo posible para que Doumouni funcione bien, pero la aplicación se ofrece tal cual: puede tener errores o interrumpirse. Dentro de lo que permite la ley, no somos responsables de los daños indirectos relacionados con su uso. Nada en estas condiciones elimina los derechos que la ley te garantiza como consumidor.'],
    ['13. Cambios', 'Podemos modificar estas condiciones. Si un cambio es importante, te avisaremos en la aplicación antes de que se aplique. Seguir usando Doumouni después significa que lo aceptas.'],
    ['14. Ley aplicable', 'Estas condiciones se rigen por las leyes de Nuevo Brunswick y las leyes federales de Canadá aplicables. En caso de desacuerdo, primero intentamos llegar a un acuerdo amistoso; si no, son competentes los tribunales de Nuevo Brunswick, salvo que la ley de tu provincia te dé derecho a acudir a los tuyos.'],
    ['15. Contacto', 'Para una pregunta, una queja o una solicitud: Ajustes → Ayuda → Informar de un problema. Respondemos lo antes posible.'],
  ] },
};
export function termsView(v) {
  const T = TERMS[lang()] || TERMS.fr;
  v.innerHTML = `<div class="top">${back('#/parametres/aide')}<h1 data-notr>${T.title}</h1></div>
    <p class="muted small doc-note" data-notr>${T.date} · ${T.note}</p>
    <div class="card stack doc" data-notr>${T.s.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}</div>`;
}

const WHO = { all: 'Tout le monde', followers: 'Mes followers', nobody: 'Personne' };

// ---- Règles de la communauté (cuisine uniquement) ----
const RULES = {
  fr: { title: 'Règles de la communauté', intro: 'Doumouni est réservé à la cuisine. Ces règles protègent tout le monde : les créateurs, les familles et l’application.', s: [
    ['🍳 Seulement la cuisine', 'Recettes, plats, techniques, ingrédients, ustensiles et équipements de cuisine, restaurants. Tout autre contenu (politique, publicité sans lien avec la cuisine, contenus personnels sans rapport) est supprimé.'],
    ['🎥 Vidéos et photos', 'Chaque vidéo accompagne une vraie recette, avec ses ingrédients et ses étapes. Une vidéo sans lien avec la recette est supprimée.'],
    ['🔗 Liens', 'Les liens doivent mener vers de la cuisine : une recette, un ustensile, un restaurant. Les liens vers d’autres sujets, les arnaques et le spam sont interdits.'],
    ['©️ Ton propre contenu', 'Publie seulement tes recettes, photos et vidéos, ou celles que tu as le droit d’utiliser. Copier le travail d’un autre créateur est interdit.'],
    ['🤝 Respect', 'Pas d’insultes, de harcèlement, de haine, de moqueries sur l’origine, la religion ou le physique. Les notes portent sur la recette, jamais sur la personne.'],
    ['⚠️ Sécurité', 'Pas de recette dangereuse, pas de conseil médical. Indique clairement les allergènes et les règles d’hygiène importantes.'],
    ['🔞 Contenus interdits', 'Nudité, violence, drogues, armes, contenus illégaux au Canada : supprimés immédiatement.'],
    ['🚫 Sanctions', 'Un contenu qui ne respecte pas ces règles est supprimé. En cas de récidive ou de faute grave, le compte peut être suspendu ou banni définitivement.'],
    ['🚩 Signaler', 'Tu vois un contenu qui ne respecte pas ces règles ? Touche « Signaler » sur la recette, le commentaire ou le compte. Nous vérifions chaque signalement.'],
  ] },
  en: { title: 'Community rules', intro: 'Doumouni is for cooking only. These rules protect everyone: creators, families and the app.', s: [
    ['🍳 Cooking only', 'Recipes, dishes, techniques, ingredients, kitchen tools and equipment, restaurants. Any other content (politics, ads unrelated to cooking, unrelated personal content) is removed.'],
    ['🎥 Videos and photos', 'Every video goes with a real recipe, with its ingredients and steps. A video unrelated to the recipe is removed.'],
    ['🔗 Links', 'Links must lead to cooking: a recipe, a kitchen tool, a restaurant. Links to other topics, scams and spam are forbidden.'],
    ['©️ Your own content', 'Only post your own recipes, photos and videos, or ones you have the right to use. Copying another creator’s work is forbidden.'],
    ['🤝 Respect', 'No insults, harassment, hate, or mockery about origin, religion or appearance. Ratings are about the recipe, never the person.'],
    ['⚠️ Safety', 'No dangerous recipes, no medical advice. Clearly state allergens and important hygiene rules.'],
    ['🔞 Forbidden content', 'Nudity, violence, drugs, weapons, content illegal in Canada: removed immediately.'],
    ['🚫 Sanctions', 'Content that breaks these rules is removed. For repeated or serious breaches, the account may be suspended or permanently banned.'],
    ['🚩 Report', 'See content that breaks these rules? Tap “Report” on the recipe, comment or account. We check every report.'],
  ] },
  es: { title: 'Normas de la comunidad', intro: 'Doumouni es solo para la cocina. Estas normas protegen a todos: los creadores, las familias y la aplicación.', s: [
    ['🍳 Solo cocina', 'Recetas, platos, técnicas, ingredientes, utensilios y equipos de cocina, restaurantes. Cualquier otro contenido (política, publicidad sin relación con la cocina, contenido personal sin relación) se elimina.'],
    ['🎥 Vídeos y fotos', 'Cada vídeo acompaña una receta real, con sus ingredientes y pasos. Un vídeo sin relación con la receta se elimina.'],
    ['🔗 Enlaces', 'Los enlaces deben llevar a la cocina: una receta, un utensilio, un restaurante. Los enlaces a otros temas, las estafas y el spam están prohibidos.'],
    ['©️ Tu propio contenido', 'Publica solo tus recetas, fotos y vídeos, o los que tienes derecho a usar. Copiar el trabajo de otro creador está prohibido.'],
    ['🤝 Respeto', 'Sin insultos, acoso, odio ni burlas sobre el origen, la religión o el físico. Las notas valoran la receta, nunca a la persona.'],
    ['⚠️ Seguridad', 'Sin recetas peligrosas ni consejos médicos. Indica claramente los alérgenos y las normas de higiene importantes.'],
    ['🔞 Contenido prohibido', 'Desnudez, violencia, drogas, armas, contenido ilegal en Canadá: eliminado de inmediato.'],
    ['🚫 Sanciones', 'Un contenido que no respeta estas normas se elimina. En caso de reincidencia o falta grave, la cuenta puede suspenderse o expulsarse definitivamente.'],
    ['🚩 Informar', '¿Ves un contenido que no respeta estas normas? Toca «Informar» en la receta, el comentario o la cuenta. Revisamos cada aviso.'],
  ] },
};
export function rulesView(v) {
  const T = RULES[lang()] || RULES.fr;
  v.innerHTML = `<div class="top">${back('#/parametres/aide')}<h1 data-notr>${T.title}</h1></div>
    <p class="muted doc-note" data-notr>${T.intro}</p>
    <div class="card stack doc rules" data-notr>${T.s.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}</div>`;
}

// ---- Politique de confidentialité complète (LPRPDE, Nouveau-Brunswick ; partie Québec) ----
const POLICY = {
  fr: { title: 'Politique complète', s: [
    ['Qui est responsable', 'Doumouni, exploité depuis le Nouveau-Brunswick (Canada), est responsable de tes renseignements personnels. Pour toute question : Paramètres → Aide → Signaler un problème.'],
    ['Pourquoi nous les utilisons', 'Seulement pour faire marcher l’application : ton compte, tes recettes, tes favoris, tes messages, ta liste de courses et tes réglages. Jamais pour te vendre ou te profiler.'],
    ['Ton consentement', 'En créant ton compte, tu acceptes cette politique ; la date et la version sont gardées. Tu peux retirer ton accord à tout moment en supprimant ton compte.'],
    ['Partage', 'Nous ne vendons ni ne louons tes données. Quand l’application aura un serveur, elle utilisera des prestataires techniques (hébergement des comptes et des vidéos) liés par contrat à la même confidentialité.'],
    ['Durée de conservation', 'Tes données sont gardées tant que ton compte existe. Quand tu le supprimes, elles sont effacées. L’historique des recettes vues peut s’effacer tout seul après 30 jours (Mes données).'],
    ['Sécurité', 'Ton mot de passe n’est jamais gardé en clair. Tu peux verrouiller l’application avec un code. En cas d’incident grave, nous te préviendrons comme la loi l’exige.'],
    ['Enfants', 'Un enfant de moins de 13 ans peut utiliser Doumouni avec l’accord d’un parent ou tuteur. Son compte est privé, et les commentaires et conversations sont fermés tant que le parent ne les ouvre pas avec son code. Nous ne demandons à l’enfant que le strict nécessaire.'],
    ['Résidents du Québec', 'Tu as le droit d’accéder à tes renseignements, de les faire corriger, d’en obtenir une copie et de retirer ton consentement. Écris-nous par « Signaler un problème ». Tu peux aussi t’adresser à la Commission d’accès à l’information du Québec.'],
    ['Changements', 'Si cette politique change de façon importante, l’application te le dira avant que le changement s’applique.'],
  ] },
  en: { title: 'Full policy', s: [
    ['Who is responsible', 'Doumouni, operated from New Brunswick (Canada), is responsible for your personal information. For any question: Settings → Help → Report a problem.'],
    ['Why we use it', 'Only to run the app: your account, recipes, favourites, messages, shopping list and settings. Never to sell to you or profile you.'],
    ['Your consent', 'By creating your account you accept this policy; the date and version are kept. You can withdraw your consent at any time by deleting your account.'],
    ['Sharing', 'We never sell or rent your data. Once the app has a server, it will use technical providers (account and video hosting) bound by contract to the same confidentiality.'],
    ['Retention', 'Your data is kept while your account exists. When you delete it, it is erased. Your history of viewed recipes can erase itself after 30 days (My data).'],
    ['Security', 'Your password is never stored in clear text. You can lock the app with a code. In case of a serious incident, we will notify you as the law requires.'],
    ['Children', 'A child under 13 can use Doumouni with the consent of a parent or guardian. Their account is private, and comments and conversations stay closed until the parent opens them with their code. We only ask the child for what is strictly necessary.'],
    ['Quebec residents', 'You have the right to access your information, have it corrected, get a copy and withdraw your consent. Write to us via “Report a problem”. You can also contact the Commission d’accès à l’information du Québec.'],
    ['Changes', 'If this policy changes significantly, the app will tell you before the change applies.'],
  ] },
  es: { title: 'Política completa', s: [
    ['Quién es responsable', 'Doumouni, gestionado desde Nuevo Brunswick (Canadá), es responsable de tus datos personales. Para cualquier pregunta: Ajustes → Ayuda → Informar de un problema.'],
    ['Para qué los usamos', 'Solo para que la aplicación funcione: tu cuenta, tus recetas, tus favoritos, tus mensajes, tu lista de la compra y tus ajustes. Nunca para venderte nada ni crear un perfil tuyo.'],
    ['Tu consentimiento', 'Al crear tu cuenta aceptas esta política; se guardan la fecha y la versión. Puedes retirar tu consentimiento en cualquier momento eliminando tu cuenta.'],
    ['Compartir', 'Nunca vendemos ni alquilamos tus datos. Cuando la aplicación tenga servidor, usará proveedores técnicos (alojamiento de cuentas y vídeos) obligados por contrato a la misma confidencialidad.'],
    ['Conservación', 'Tus datos se guardan mientras exista tu cuenta. Cuando la eliminas, se borran. El historial de recetas vistas puede borrarse solo después de 30 días (Mis datos).'],
    ['Seguridad', 'Tu contraseña nunca se guarda en texto claro. Puedes bloquear la aplicación con un código. En caso de incidente grave, te avisaremos como exige la ley.'],
    ['Menores', 'Un menor de 13 años puede usar Doumouni con el consentimiento de un padre, madre o tutor. Su cuenta es privada, y los comentarios y conversaciones permanecen cerrados hasta que el padre los abra con su código. Solo pedimos al menor lo estrictamente necesario.'],
    ['Residentes de Quebec', 'Tienes derecho a acceder a tus datos, corregirlos, obtener una copia y retirar tu consentimiento. Escríbenos con «Informar de un problema». También puedes dirigirte a la Commission d’accès à l’information du Québec.'],
    ['Cambios', 'Si esta política cambia de forma importante, la aplicación te avisará antes de que el cambio se aplique.'],
  ] },
};
const policyHtml = () => { const P = POLICY[lang()] || POLICY.fr; return `<div class="section set-h">${icon('info', { size: 18 })}<h2 data-notr>${P.title}</h2></div><div class="card stack doc" data-notr>${P.s.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}</div>`; };

export function privacyView(v) {
  const a = S.account();
  const p = a ? S.privacy() : null;
  const row = (ic, title, text) => `<div class="pv-row"><span class="set-ic">${icon(ic, { size: 18 })}</span><div class="grow"><b>${title}</b><p class="small muted">${text}</p></div></div>`;
  const who = (what, val) => `<div class="set-row set-pad"><span class="grow">${what}</span><b class="small">${val}</b></div>`;
  v.innerHTML = `<div class="top">${back('#/parametres/aide')}<h1>Confidentialité</h1></div>
    <p class="muted small doc-note">Dernière mise à jour : 4 décembre 2026. Doumouni suit la loi fédérale canadienne sur la protection des renseignements personnels (LPRPDE).</p>

    <div class="card pv-sum stack">
      ${row('phone', 'Tes données restent sur ton téléphone', 'Dans cette version, rien n’est envoyé à un serveur : ton compte, tes recettes, tes photos et tes messages sont gardés sur cet appareil.')}
      ${row('block', 'Pas de publicité ciblée, pas de pistage', 'Aucun cookie publicitaire, aucune revente de données. Les marques sponsorisées ne reçoivent rien sur toi.')}
      ${row('lock', 'Tu décides qui voit quoi', 'Compte privé, commentaires, messages, mentions, favoris : tout se règle dans Paramètres.')}
    </div>

    ${a ? `<div class="section set-h">${icon('user', { size: 18 })}<h2>Tes réglages actuels</h2></div>
    <div class="card set list">
      ${who('Mon compte', p.private ? 'Privé' : 'Public')}
      ${who('Mes favoris sur mon profil', p.publicFavs ? 'Visibles' : 'Cachés')}
      ${who('Qui peut commenter', WHO[p.reviews])}
      ${who('Qui peut m’écrire', WHO[p.messages])}
      ${who('Qui peut me mentionner', WHO[p.mentions])}
      ${who('Comptes bloqués', S.blocked().length)}
      ${link('href="#/parametres/interactions"', 'Modifier ces réglages')}
    </div>` : ''}

    <div class="section set-h">${icon('disk', { size: 18 })}<h2>Ce que Doumouni garde</h2></div>
    <div class="card stack doc">
      <ul class="small pv-list">
        <li><b>Ton compte</b> : nom, e-mail, et une empreinte chiffrée de ton mot de passe (jamais le mot de passe lui-même).</li>
        <li><b>Ton profil</b> : nom affiché, photo, présentation ; pour un resto, l’adresse, les horaires, le téléphone et la position si tu l’ajoutes.</li>
        <li><b>Ce que tu publies</b> : recettes, plats, photos, vidéos, avis, commentaires.</li>
        <li><b>Ton activité</b> : favoris, comptes suivis, liste de courses, notes personnelles, étapes cochées, recettes vues récemment.</li>
        <li><b>Tes échanges</b> : messages privés, notifications, jetons (simulés), signalements.</li>
        <li><b>Tes réglages</b> : langue, apparence, vidéos, goûts, notifications.</li>
      </ul>
    </div>

    <div class="section set-h">${icon('globe', { size: 18 })}<h2>Qui voit quoi</h2></div>
    <div class="card set list">
      ${who('Profil et recettes publiées', 'Tout le monde, ou tes followers si ton compte est privé')}
      ${who('Avis et commentaires', 'Les personnes qui voient la recette')}
      ${who('Favoris', 'Selon ton réglage')}
      ${who('Messages privés', 'Toi et la personne')}
      ${who('Notes personnelles, courses, historique', 'Toi seul·e')}
    </div>

    <div class="section set-h">${icon('check', { size: 18 })}<h2>Tes droits</h2></div>
    <div class="card stack doc">
      <ul class="small pv-list">
        <li><b>Voir tes données</b> : Paramètres → Mon compte → Télécharger mes données.</li>
        <li><b>Les corriger</b> : modifie ton profil et tes réglages à tout moment.</li>
        <li><b>Les effacer</b> : supprime ton compte dans Paramètres ; tes données sont effacées.</li>
        <li><b>Retirer ton accord</b> : coupe les notifications, la position ou les messages quand tu veux.</li>
        <li><b>Te plaindre</b> : écris-nous d’abord (Assistance → Signaler un problème). Si la réponse ne te convient pas, tu peux t’adresser au Commissariat à la protection de la vie privée du Canada.</li>
      </ul>
    </div>

    <div class="section set-h">${icon('pin', { size: 18 })}<h2>Ta position</h2></div>
    <div class="card doc"><p class="small">Elle est demandée seulement quand tu touches « Trier par distance » dans les restos, pour les classer sur le moment. Elle n’est jamais gardée. Un resto peut, s’il le veut, enregistrer la position de son adresse dans son profil.</p></div>

    <div class="section set-h">${icon('check', { size: 18 })}<h2>Tes droits</h2></div>
    <div class="card set list">
      ${a ? link('id="pvexport"', 'Télécharger mes données<span class="small muted set-sub">Un fichier avec tout ce que l’application garde sur toi</span>') : ''}
      ${link('href="#/parametres/compte"', 'Effacer mon historique ou supprimer mon compte')}
      ${link('id="pvreport"', 'Poser une question sur mes données')}
    </div>

    ${policyHtml()}
    <p class="small muted" style="margin:14px 2px">Quand Doumouni aura un serveur commun, cette page sera mise à jour et l’application te le dira avant tout changement.</p>`;
  $('#pvexport', v)?.addEventListener('click', downloadMyData);
  $('#pvreport', v)?.addEventListener('click', () => reportSheet());
}

// ---- « Ce que les autres voient de moi » ----
function publicPreview(a, p) {
  const me = S.get().profile ? S.creator(a.id) : null;
  const yes = (txt) => `<li><span class="pv-y">✓</span>${txt}</li>`;
  const no = (txt) => `<li><span class="pv-n">✕</span>${txt}</li>`;
  const W = { all: 'tout le monde', followers: 'tes followers', nobody: 'personne' };
  return `<ul class="pv-list2 small">
    ${me ? yes(t('Ton nom, ta photo et ta présentation')) : no(t('Pas de page publique : crée ton profil de créateur pour en avoir une'))}
    ${me ? (me.city && !p.hideCity ? yes(t('Ta ville')) : no(t('Ta ville'))) : ''}
    ${me ? (p.private ? no(t('Tes recettes (seulement tes followers)')) : yes(t('Tes recettes'))) : ''}
    ${p.publicFavs ? yes(t('Tes favoris')) : no(t('Tes favoris'))}
    <li><span class="pv-y">👥</span>${t('Tes followers et abonnements :')} ${t(W[p.showFollows] || W.all)}</li>
    ${no(t('Ton adresse e-mail (jamais visible)'))}
    ${no(t('Ta liste de courses, tes notes et ton historique'))}
  </ul>`;
}

// ---- Code de verrouillage (4 chiffres, seule une empreinte est gardée) ----
export const pinHash = S.pinHash;
function pinSheet(done) {
  if (settings().pin) {
    modal(`<h2>${t('Retirer le code ?')}</h2><p class="muted">${t('L’appli s’ouvrira sans code.')}</p>
      <div class="two"><button class="btn ghost" data-close>${t('Annuler')}</button><button class="btn danger" id="ok">${t('Retirer')}</button></div>`);
    $('#ok').onclick = () => { setSetting('pin', ''); closeModal(); toast(t('Code retiré')); done(); };
    return;
  }
  const m = modal(`<h2>${t('Choisis un code à 4 chiffres')}</h2>
    <form id="pinf" class="stack" style="margin-top:10px" autocomplete="off">
      <input class="in pin-in" name="a" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="••••" aria-label="${t('Code')}">
      <input class="in pin-in" name="b" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="${t('Encore une fois')}" aria-label="${t('Confirmer le code')}">
      <p class="small muted" style="margin:0">${t('Code oublié ? Tu pourras le retirer avec le mot de passe de ton compte.')}</p>
      <div class="errmsg" id="pinerr" role="alert"></div>
      <button class="btn block">${t('Activer le code')}</button>
    </form>`);
  $('#pinf', m).onsubmit = (e) => {
    e.preventDefault();
    const a = e.target.a.value.trim(); const b = e.target.b.value.trim();
    if (!/^[0-9]{4}$/.test(a)) { $('#pinerr', m).textContent = t('Le code doit avoir 4 chiffres.'); return; }
    if (a !== b) { $('#pinerr', m).textContent = t('Les deux codes ne sont pas pareils.'); return; }
    setSetting('pin', pinHash(a)); closeModal(); toast(t('Code activé 🔒')); done();
  };
}

// ---- Contrôle parental : mise en place et code ----
function parentalSetup(done) {
  const m = modal(`<h2>${t('Contrôle parental')}</h2>
    <p class="small muted">${t('Le parent choisit un code à 4 chiffres. Les commentaires et les conversations seront fermés : vous pourrez les ouvrir avec ce code.')}</p>
    <form id="pcf" class="stack" style="margin-top:10px" autocomplete="off">
      <input class="in pin-in" name="a" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="••••" aria-label="${t('Code')}">
      <input class="in pin-in" name="b" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="${t('Encore une fois')}" aria-label="${t('Confirmer le code')}">
      <div class="errmsg" id="pcerr" role="alert"></div>
      <button class="btn block">${t('Activer le contrôle parental')}</button>
    </form>`);
  $('#pcf', m).onsubmit = (e) => {
    e.preventDefault();
    const a = e.target.a.value.trim(); const b = e.target.b.value.trim();
    if (!/^[0-9]{4}$/.test(a)) { $('#pcerr', m).textContent = t('Le code doit avoir 4 chiffres.'); return; }
    if (a !== b) { $('#pcerr', m).textContent = t('Les deux codes ne sont pas pareils.'); return; }
    S.setParental({ on: true, pin: S.pinHash(a), comments: false, messages: false });
    closeModal(); toast(t('Contrôle parental activé 🔒')); done();
  };
}
function askParentPin(ok) {
  const m = modal(`<h2>${t('Code parental')}</h2>
    <form id="pcq" class="stack" style="margin-top:10px" autocomplete="off">
      <input class="in pin-in" name="c" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="••••" aria-label="${t('Code parental')}">
      <div class="errmsg" id="pcqerr" role="alert"></div>
      <div class="two"><button type="button" class="btn ghost" data-close>${t('Annuler')}</button><button class="btn">${t('Valider')}</button></div>
    </form>`);
  setTimeout(() => $('#pcq input', m)?.focus(), 50);
  $('#pcq', m).onsubmit = (e) => {
    e.preventDefault();
    if (S.tryWait('parent')) { $('#pcqerr', m).textContent = t('Trop d’essais. Réessaie dans') + ' ' + S.tryWait('parent') + ' s.'; return; }
    if (!S.parentalPinOk(e.target.c.value.trim())) { S.tryFail('parent'); $('#pcqerr', m).textContent = t('Code incorrect.'); return; }
    S.tryOk('parent');
    closeModal(); ok();
  };
}

// ---- Nous contacter : seulement par courriel ----
export function contactSheet() {
  const SUBJ = [['question', 'Une question'], ['partner', 'Marque ou partenariat'], ['creator', 'Devenir créateur'], ['press', 'Presse et médias'], ['copyright', 'Droit d’auteur'], ['account', 'Mon compte'], ['idea', 'Une idée pour l’appli'], ['other', 'Autre']];
  let subj = 'question';
  const m = modal(`<h2>${t('Nous contacter')}</h2>
    <p class="small muted">${t('Écris-nous par courriel : nous répondons dès que possible.')}</p>
    <div class="ct-mail"><span class="set-ic">${icon('comment', { size: 18 })}</span><b data-notr>${esc(CONTACT_EMAIL)}</b></div>
    <p class="small muted" style="margin:12px 0 6px">${t('C’est à propos de…')}</p>
    <div class="chips wrap" id="ctk">${SUBJ.map(([id, l]) => `<button type="button" class="chip ${id === subj ? 'on' : ''}" data-s="${id}">${t(l)}</button>`).join('')}</div>
    <div class="two" style="margin-top:14px"><button class="btn ghost" id="ctcopy">${icon('copy', { size: 18 })}<span>${t('Copier l’adresse')}</span></button><a class="btn" id="ctmail" href="#">${icon('share', { size: 18 })}<span>${t('Écrire')}</span></a></div>
    <p class="small muted" style="margin:12px 0 0">${t('Pour un bug ou un contenu inapproprié, « Signaler un problème » est plus rapide.')}</p>`);
  const setHref = () => {
    const label = t(SUBJ.find(([id]) => id === subj)[1]);
    $('#ctmail', m).href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Doumouni · ' + label)}`;
  };
  setHref();
  $('#ctk', m).onclick = (e) => { const c = e.target.closest('[data-s]'); if (!c) return; subj = c.dataset.s; m.querySelectorAll('#ctk .chip').forEach((x) => x.classList.toggle('on', x === c)); setHref(); };
  $('#ctcopy', m).onclick = async () => {
    try { await navigator.clipboard.writeText(CONTACT_EMAIL); toast(t('Adresse copiée')); } catch { toast(CONTACT_EMAIL); }
  };
}

// ---- Inviter mes amis : partage de l'appli (WhatsApp, SMS… via le menu du téléphone, sinon copie du lien) ----
export async function inviteFriends() {
  const url = location.origin + location.pathname;
  const text = t('Je cuisine avec Doumouni : des recettes avec les vraies quantités, une liste de courses et des vidéos. Viens essayer !');
  try {
    if (navigator.share) { await navigator.share({ title: 'Doumouni', text, url }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast(t('Lien copié : colle-le dans une conversation')); } catch { toast(url); }
}

// ---- À propos de Doumouni : l'histoire ----
const ABOUT = {
  fr: { title: 'À propos de Doumouni', s: [
    ['🍲 Le nom', '« Doumouni » veut dire « la nourriture » en bambara, une langue du Mali. Un mot simple, pour une idée simple : partager ce qu’on mange, et la façon de le préparer.'],
    ['💡 Pourquoi Doumouni', 'Sur les réseaux, on voit des recettes passer en quelques secondes, sans les quantités. On a envie de les refaire, mais on ne sait pas combien mettre. Doumouni est né pour ça : des recettes qu’on peut vraiment refaire, avec les quantités exactes et des étapes claires.'],
    ['👩‍🍳 Les créateurs d’abord', 'Chaque recette reste attachée à la personne qui l’a créée. Son nom est toujours visible, et on peut la suivre et la remercier.'],
    ['🌍 Pour tout le monde', 'Créé au Nouveau-Brunswick, au Canada, par un passionné de cuisine originaire du Mali. Doumouni accueille toutes les cuisines et tous les âges : on y apprend à cuisiner, tout simplement.'],
    ['🤝 Nos promesses', 'Des recettes gratuites, des quantités précises, la cuisine et rien d’autre, et le respect de ta vie privée : aucune revente de tes données.'],
  ] },
  en: { title: 'About Doumouni', s: [
    ['🍲 The name', '“Doumouni” means “food” in Bambara, a language of Mali. A simple word for a simple idea: sharing what we eat, and how to make it.'],
    ['💡 Why Doumouni', 'On social media, recipes flash by in seconds, without quantities. You want to make them, but you don’t know how much to use. Doumouni was born for that: recipes you can really make, with exact quantities and clear steps.'],
    ['👩‍🍳 Creators first', 'Every recipe stays linked to the person who created it. Their name is always visible, and you can follow and thank them.'],
    ['🌍 For everyone', 'Created in New Brunswick, Canada, by a cooking lover from Mali. Doumouni welcomes every cuisine and every age: it’s simply a place to learn to cook.'],
    ['🤝 Our promises', 'Free recipes, exact quantities, cooking and nothing else, and respect for your privacy: your data is never sold.'],
  ] },
  es: { title: 'Acerca de Doumouni', s: [
    ['🍲 El nombre', '«Doumouni» significa «la comida» en bambara, una lengua de Malí. Una palabra sencilla para una idea sencilla: compartir lo que comemos y cómo prepararlo.'],
    ['💡 Por qué Doumouni', 'En las redes, las recetas pasan en segundos, sin cantidades. Dan ganas de hacerlas, pero no sabes cuánto poner. Doumouni nació para eso: recetas que de verdad puedes hacer, con las cantidades exactas y pasos claros.'],
    ['👩‍🍳 Primero los creadores', 'Cada receta sigue unida a la persona que la creó. Su nombre siempre es visible, y puedes seguirla y darle las gracias.'],
    ['🌍 Para todos', 'Creado en Nuevo Brunswick, Canadá, por un apasionado de la cocina originario de Malí. Doumouni acoge todas las cocinas y todas las edades: es un lugar para aprender a cocinar, simplemente.'],
    ['🤝 Nuestras promesas', 'Recetas gratis, cantidades precisas, cocina y nada más, y respeto por tu privacidad: nunca vendemos tus datos.'],
  ] },
};
export function aboutView(v) {
  const A = ABOUT[lang()] || ABOUT.fr;
  v.innerHTML = `<div class="top">${back('#/parametres/aide')}<h1 data-notr>${A.title}</h1></div>
    <div class="about-hero"><span class="logo">${icon('chef', { size: 34 })}</span><b>Doumouni</b></div>
    <div class="card stack doc about" data-notr>${A.s.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}</div>
    <div class="two" style="margin-top:14px"><button class="btn ghost" id="abinv">${icon('share', { size: 18 })}<span>${t('Inviter mes amis')}</span></button><button class="btn" id="abct">${icon('comment', { size: 18 })}<span>${t('Nous contacter')}</span></button></div>
    <p class="center small muted" style="margin-top:16px">Doumouni · version ${VERSION}</p>`;
  $('#abinv', v).onclick = () => inviteFriends();
  $('#abct', v).onclick = () => contactSheet();
}
