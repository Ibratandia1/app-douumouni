// Notifications (#/notifs), messages privés (#/messages, #/messages/:id) et défi de la semaine (#/defi).
import * as S from './store.js';
import { esc, $, toast, back, recipeCard, bindFavs, modal, closeModal } from './ui.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { ago } from './social.js';
import { challengeOf } from './rules.js';
import { needAccount } from './account.js';
import { settings, setSetting } from './settings.js';
import { go } from './app.js';

const initials = (n) => (n || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const avatarOf = (id, name) => {
  const c = S.creator(id);
  return c ? `<img class="nt-av" src="${c.avatar}" alt="">` : `<span class="nt-av ini">${esc(initials(name))}</span>`;
};

// Familles de notifications : réglage (Paramètres → Notifications) et filtre en haut de la liste
export const KINDS = [
  { id: 'follows', label: 'Abonnés', types: ['follow', 'freq', 'faccept'] },
  { id: 'reviews', label: 'Commentaires', types: ['comment', 'reply', 'mention'] },
  { id: 'recipes', label: 'Recettes', types: ['recipe'] },
  { id: 'tokens', label: 'Jetons', types: ['tip', 'fan'] },
  { id: 'messages', label: 'Messages', types: ['message'] },
];
const kindOf = (n) => KINDS.find((k) => k.types.includes(n.type));
// Réglage « Notifications » : quels types afficher
const ALLOWED = (n) => settings().notif?.[kindOf(n)?.id] !== false;
/** Nombre affiché sur la cloche (0 si les notifications sont en pause). Les messages ont leur pastille à part. */
export const bellCount = () => (settings().notif?.pause ? 0 : S.notifications().filter((n) => !n.read && n.type !== 'message' && ALLOWED(n)).length);
// Messages : une pastille par personne (même si elle a écrit plusieurs messages), sans compter les demandes
export const msgCount = () => (settings().notif?.pause ? 0 : new Set(S.notifications().filter((n) => !n.read && n.type === 'message' && ALLOWED(n) && !S.isMsgRequest(n.from)).map((n) => n.from)).size);
const dayGroup = (iso) => {
  const d = new Date(iso);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = (today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000;
  return diff <= 0 ? 'Aujourd’hui' : diff === 1 ? 'Hier' : diff < 7 ? 'Cette semaine' : 'Plus ancien';
};
function notifText(n) {
  const who = `<b>${esc(n.fromName || 'Quelqu’un')}</b>`;
  const r = n.rid ? S.recipe(n.rid) : null;
  const what = r ? `« ${esc(r.title)} »` : '';
  switch (n.type) {
    case 'follow': return `${who} <span>te suit maintenant.</span>`;
    case 'freq': return `${who} <span>veut te suivre.</span>`;
    case 'faccept': return `${who} <span>a accepté ta demande.</span>`;
    case 'recipe': return `${who} <span>a publié</span> ${what}`;
    case 'comment': return `${who} <span>a commenté</span> ${what}`;
    case 'reply': return `${who} <span>a répondu à ton commentaire.</span>`;
    case 'mention': return `${who} <span>t’a mentionné·e dans un commentaire.</span>`;
    case 'tip': return `${who} <span>t’a offert ${n.n} jetons.</span>`;
    case 'cooked': return `${who} <span>a cuisiné ta recette</span> ${what} 🎉`;
    case 'fan': return `${who} <span>est devenu·e ton fan.</span>`;
    case 'message': return `${who} <span>t’a envoyé un message.</span>`;
    default: return who;
  }
}
const notifLink = (n) => (n.type === 'message' ? `#/messages/${n.from}` : n.type === 'freq' ? '#/followers' : n.rid ? `#/r/${n.rid}` : `#/c/${n.from}`);

export function notifsView(v) {
  if (!S.loggedIn()) {
    v.innerHTML = `<div class="top">${back('#/')}<h1>Notifications</h1></div>
      <div class="empty"><div class="big">${icon('bell', { size: 38 })}</div><p>Connecte-toi pour recevoir tes notifications : nouveaux followers, commentaires, jetons reçus…</p><a class="btn" href="#/compte">Se connecter</a></div>`;
    return;
  }
  const all = S.notifications().filter(ALLOWED);
  const unread = new Set(all.filter((n) => !n.read).map((n) => n.id)); // gardées en surbrillance pendant la visite
  let filter = 'all';
  const draw = () => {
    const st = settings().notif || {};
    const kinds = KINDS.filter((k) => st[k.id] !== false && all.some((n) => k.types.includes(n.type)));
    const list = filter === 'all' ? all : all.filter((n) => kindOf(n)?.id === filter);
    const groups = [];
    for (const n of list) { const g = dayGroup(n.at); if (groups[groups.length - 1]?.g !== g) groups.push({ g, items: [] }); groups[groups.length - 1].items.push(n); }
    v.innerHTML = `<div class="top">${back('#/')}<h1 class="grow">Notifications</h1>
        <a class="iconbtn flat" href="#/parametres/notifications" aria-label="Réglages des notifications">${icon('gear')}</a></div>
      ${st.pause ? `<div class="card row nt-pause">${icon('moon', { size: 20 })}<div class="grow small"><b>Notifications en pause</b><br><span class="muted">La cloche n’affiche plus de pastille.</span></div><button class="btn sm" id="unpause">Réactiver</button></div>` : ''}
      ${kinds.length > 1 ? `<div class="chips nt-filter">${[{ id: 'all', label: 'Tout' }, ...kinds].map((k) => `<button class="chip ${filter === k.id ? 'on' : ''}" data-f="${k.id}">${k.label}</button>`).join('')}</div>` : ''}
      ${list.length ? groups.map(({ g, items }) => `<h2 class="nt-g">${g}</h2><div class="nt-list">${items.map(row).join('')}</div>`).join('')
        + `<button class="btn ghost block nt-clear" id="clear">${icon('trash', { size: 18 })}<span>Effacer toutes les notifications</span></button>`
      : `<div class="empty"><div class="big">${icon('bell', { size: 38 })}</div><p>Rien de nouveau pour l’instant.<br>Quand quelqu’un te suit, commente ta recette ou t’offre des jetons, tu le verras ici.</p></div>`}`;
  };
  const row = (n) => {
    const r = n.rid ? S.recipe(n.rid) : null;
    const quote = n.text && ['comment', 'reply', 'mention', 'message', 'tip'].includes(n.type);
    const back2 = n.type === 'follow' && S.creator(n.from) && !S.isFollowing(n.from) && !S.isBlocked(n.from);
    return `<div class="nt ${unread.has(n.id) ? 'new' : ''}">
      <a class="nt-main" href="${notifLink(n)}">
        ${avatarOf(n.from, n.fromName)}
        <div class="grow"><div class="nt-t">${notifText(n)}</div>${quote ? `<div class="nt-q small muted" data-notr>« ${esc(n.text)} »</div>` : ''}<div class="small muted">${ago(n.at)}</div></div>
        ${r ? `<img class="nt-th" src="${S.src(r.photo)}" alt="">` : ''}
      </a>
      ${back2 ? `<button class="btn sm" data-followback="${esc(n.from)}">Suivre en retour</button>` : ''}
      ${n.type === 'mention' && n.cid && S.privacy().mentionApprove && !S.mentionDecided(n.cid) ? `<span class="nt-acts"><button class="btn sm" data-mok="${esc(n.cid)}">Accepter</button><button class="btn ghost sm" data-mno="${esc(n.cid)}">Refuser</button></span>` : ''}
      ${unread.has(n.id) ? '<span class="nt-dot" aria-label="Nouveau"></span>' : ''}
    </div>`;
  };
  v.addEventListener('click', (e) => {
    const mk = e.target.closest('[data-mok],[data-mno]');
    if (!mk) return;
    e.preventDefault(); e.stopPropagation();
    S.answerMention(mk.dataset.mok || mk.dataset.mno, !!mk.dataset.mok);
    toast(t(mk.dataset.mok ? 'Mention acceptée' : 'Mention refusée : le commentaire est masqué pour toi'));
    mk.closest('.nt-acts')?.remove();
  }, true);
  v.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.f) { filter = b.dataset.f; draw(); }
    else if (b.dataset.followback) { S.toggleFollow(b.dataset.followback); toast('Tu suis ce compte en retour'); draw(); }
    else if (b.id === 'unpause') { setSetting('notif', { ...settings().notif, pause: false }); toast('Notifications réactivées'); draw(); }
    else if (b.id === 'clear') {
      modal(`<h2>Effacer toutes les notifications ?</h2><p class="muted">Elles disparaîtront de cette liste. Tes messages, eux, restent dans « Messages ».</p>
        <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn danger" id="ok">Effacer</button></div>`);
      $('#ok').onclick = () => { S.clearNotifications(); all.length = 0; closeModal(); toast('Notifications effacées'); draw(); };
    }
  };
  draw();
  S.markAllRead((n) => n.type !== 'message'); // vues : plus « nouvelles » au prochain passage (les messages se lisent dans leur conversation)
  document.dispatchEvent(new Event('doumouni:badges'));
}

/** Liste de mes conversations (sans en-tête) : écran Messages et onglet Moi → Messages. */
export function conversationsHTML() {
  if (!S.loggedIn()) {
    return `<div class="empty"><div class="big">${icon('comment', { size: 38 })}</div><p>Connecte-toi pour écrire aux créateurs et aux restos.</p><a class="btn" href="#/compte">Se connecter</a></div>`;
  }
  const all = S.conversations();
  const fresh = new Set(S.notifications().filter((n) => n.type === 'message' && !n.read).map((n) => n.from));
  const reqs = all.filter((c) => S.isMsgRequest(c.cid));
  const convs = all.filter((c) => !S.isMsgRequest(c.cid));
  const reqHTML = reqs.length ? `<details class="msg-req"><summary>${icon('comment', { size: 18 })}<span class="grow">Demandes de messages</span><span class="me-tn">${reqs.length}</span></summary><p class="small muted">De personnes que tu ne suis pas. Ouvre une demande et réponds pour l’accepter.</p><div class="nt-list">${reqs.map(({ cid, last }) => { const c = S.personOf(cid); return `<a class="nt" href="#/messages/${esc(cid)}">${avatarOf(cid, c?.name)}<div class="grow"><b>${esc(c?.name || 'Compte')}</b><div class="small muted msg-last" data-notr>${esc(last.text)}</div></div><span class="small muted">${ago(last.at)}</span></a>`; }).join('')}</div></details>` : '';
  return reqHTML + (convs.length ? `<div class="nt-list">${convs.map(({ cid, last }) => {
      const c = S.personOf(cid);
      return `<a class="nt ${fresh.has(cid) ? 'new' : ''}" href="#/messages/${esc(cid)}">${avatarOf(cid, c?.name)}<div class="grow"><b>${esc(c?.name || 'Compte')}</b><div class="small muted msg-last" data-notr>${last.from === S.account().id ? '<span>Toi : </span>' : ''}${esc(last.text)}</div></div><span class="small muted">${ago(last.at)}</span>${fresh.has(cid) ? '<span class="nt-dot" aria-label="Nouveau"></span>' : ''}</a>`;
    }).join('')}</div>`
    : reqs.length ? '' : `<div class="empty"><div class="big">${icon('comment', { size: 38 })}</div><p>Aucun message.<br>Va sur la page d’un créateur ou d’un resto et touche « Message ».</p></div>`);
}

export function messagesView(v) {
  v.innerHTML = `<div class="top">${back('#/moi?tab=messages')}<h1>Messages</h1></div>${conversationsHTML()}`;
}

export function threadView(v, cid) {
  const c = S.personOf(cid);
  if (!c) { go('#/messages'); return; }
  if (!needAccount('Crée un compte pour envoyer des messages.')) { go('#/c/' + cid); return; }
  S.markAllRead((n) => n.type === 'message' && n.from === cid); // conversation ouverte : ses messages sont lus
  document.dispatchEvent(new Event('doumouni:badges'));
  const draw = () => {
    const msgs = S.thread(cid);
    const me = S.account().id;
    const can = S.canMessage(cid);
    v.innerHTML = `<div class="top">${back('#/moi?tab=messages')}<a class="row grow" href="${c.noPage ? '#/moi?tab=messages' : '#/c/' + esc(cid)}" style="gap:10px">${avatarOf(cid, c.name)}<h1 style="font-size:1.15rem">${esc(c.name)}</h1></a></div>
      <div class="th">
        ${msgs.length ? msgs.map((m) => `<div class="bub ${m.from === me ? 'me' : ''}"><p data-notr>${esc(m.text)}</p><span>${ago(m.at)}</span></div>`).join('')
          : `<p class="small muted center" style="margin:24px 0">Commence la conversation avec ${esc(c.name)}.</p>`}
      </div>
      ${can ? `<form class="cs-form th-form" id="thf"><input class="in" name="t" maxlength="1000" placeholder="Écrire un message…" autocomplete="off" aria-label="Écrire un message"><button class="btn" aria-label="Envoyer">${icon('next', { size: 20 })}</button></form>`
        : !S.parentalAllows('messages') ? `<p class="small muted center">${t('Les conversations sont fermées par le contrôle parental.')}</p>`
        : `<p class="small muted center">${S.privacyOf(cid).messages === 'nobody' ? 'Ce compte ne reçoit pas de messages.' : 'Seules les personnes qui suivent ce compte peuvent lui écrire. Suis-le d’abord.'}</p>`}
      <p class="small muted center" style="margin-top:8px">Version de test : les messages restent sur cet appareil.</p>`;
    window.scrollTo(0, document.body.scrollHeight);
    const f = $('#thf', v);
    if (f) f.onsubmit = (e) => { e.preventDefault(); const bad = S.unsafeText(f.t.value); if (bad) { toast(t(bad)); return; } if (S.sendMessage(cid, f.t.value)) { draw(); $('#thf input', v)?.focus(); } };
  };
  draw();
}

// ---- Défi de la semaine -------------------------------------------------------
export function challengeView(v) {
  const ch = challengeOf();
  const draw = () => {
    const entries = S.challengeEntries(ch).map((r) => ({ r, n: S.votesFor(ch.week, r.id) })).sort((a, b) => b.n - a.n || b.r.likes - a.r.likes);
    const mine = S.myVote(ch.week);
    v.innerHTML = `<div class="top">${back('#/')}<h1>Défi de la semaine</h1></div>
      <div class="card ch-hero">
        <span class="ch-ic">${icon('star', { size: 26, fill: true })}</span>
        <div class="grow"><b>${esc(ch.title)}</b><p class="small muted" style="margin:2px 0 0">${esc(ch.desc)}</p></div>
      </div>
      <p class="small muted" style="margin:10px 2px">Un vote par semaine. Pour participer, publie une recette et coche « Participer au défi ».</p>
      <div class="two"><a class="btn" href="#/publier">Participer</a><a class="btn ghost" href="#/recherche">Chercher des recettes</a></div>
      <div class="section"><h2>Participations</h2><span class="small muted">${entries.length}</span></div>
      ${entries.length ? `<div class="ch-list">${entries.map(({ r, n }, i) => `<div class="ch-row">
          <span class="ch-rank">${i + 1}</span>
          <div class="ch-card">${recipeCard(r)}</div>
          <button class="btn ${mine === r.id ? '' : 'ghost'} sm ch-vote" data-vote="${esc(r.id)}">${icon('star', { size: 16, fill: mine === r.id })}<span>${n}</span></button>
        </div>`).join('')}</div>`
        : `<div class="empty"><div class="big">${icon('star', { size: 38 })}</div><p>Pas encore de participation.<br>Sois la première personne à relever le défi !</p></div>`}`;
    bindFavs(v);
  };
  v.addEventListener('click', (e) => {
    const b = e.target.closest('[data-vote]');
    if (!b) return;
    e.preventDefault();
    if (!needAccount('Crée un compte pour voter.')) return;
    S.vote(ch.week, b.dataset.vote);
    toast('Merci pour ton vote ★');
    draw();
  });
  draw();
}
