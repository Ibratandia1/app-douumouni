// Interactions sociales communes au fil et aux fiches : j'aime (double toucher), commentaires, partage.
// (Les dons = jetons offerts : tipSheet dans wallet.js.)
import * as S from './store.js';
import { esc, $, $$, toast, modal, closeModal, fmtCount } from './ui.js';
import { icon, heartIcon } from './icons.js';
import { tipSheet } from './wallet.js';
import { settings } from './settings.js';
import { loc, t } from './i18n.js';

/** « il y a 5 min », « il y a 3 j »… */
export function ago(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'à l’instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `il y a ${Math.floor(s / 86400)} j`;
  return new Date(iso).toLocaleDateString(loc());
}
const initials = (n) => (n || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

/** Grand cœur qui apparaît là où on a touché deux fois. */
export function likeBurst(box, x, y) {
  const h = document.createElement('div');
  h.className = 'burst';
  h.innerHTML = heartIcon(true, 96);
  const r = box.getBoundingClientRect();
  h.style.left = (x - r.left) + 'px';
  h.style.top = (y - r.top) + 'px';
  box.appendChild(h);
  setTimeout(() => h.remove(), 900);
}
/** Double toucher sur une image = j'aime (jamais « je n'aime plus ») ; un seul toucher garde son effet (onTap). */
export function bindDoubleTap(el, rid, { onTap, onLike } = {}) {
  let last = 0, timer = null;
  el.addEventListener('click', (e) => {
    if (e.target.closest('button, a')) return; // boutons posés sur la photo
    const now = Date.now();
    if (now - last < 300) {
      clearTimeout(timer); last = 0;
      likeBurst(el, e.clientX, e.clientY);
      if (!S.isFav(rid)) { S.toggleFav(rid); toast('Ajoutée à tes favoris'); }
      onLike?.();
      return;
    }
    last = now;
    if (onTap) timer = setTimeout(() => onTap(e), 300);
  });
}

/** Barre d'actions sous le titre d'une fiche : ❤ 💬 jetons ↗ (comme dans le fil). */
export function socialBar(r) {
  const fav = S.isFav(r.id);
  const c = S.creator(r.creator);
  return `<div class="sbar" data-sbar="${esc(r.id)}">
    <button class="sb ${fav ? 'on' : ''}" data-sb="like" aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${heartIcon(fav, 22)}<span>${settings().hideLikes ? 'J’aime' : fmtCount(r.likes + (fav ? 1 : 0))}</span></button>
    <button class="sb" data-sb="comments" aria-label="Commentaires">${icon('comment', { size: 22 })}<span data-ccount>${S.commentCount(r.id)}</span></button>
    ${c && !S.isMine(r) ? `<button class="sb" data-sb="tip" aria-label="Offrir des jetons">${icon('coin', { size: 22 })}<span>Offrir</span></button>` : ''}
    <button class="sb" data-sb="share" aria-label="Partager">${icon('share', { size: 22 })}<span data-scount>${S.shareCount(r.id) || 'Partager'}</span></button>
  </div>`;
}
export function bindSocialBar(root, r, onFav) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sb]');
    if (!b || !b.closest(`[data-sbar="${CSS.escape(r.id)}"]`)) return;
    const what = b.dataset.sb;
    if (what === 'like') {
      const on = S.toggleFav(r.id);
      b.classList.toggle('on', on);
      b.innerHTML = `${heartIcon(on, 22)}<span>${settings().hideLikes ? 'J’aime' : fmtCount(r.likes + (on ? 1 : 0))}</span>`;
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      toast(on ? 'Ajoutée à tes favoris' : 'Retirée de tes favoris');
      onFav?.(on);
    } else if (what === 'comments') commentsSheet(r, (n) => $$(`[data-sbar="${CSS.escape(r.id)}"] [data-ccount]`, root).forEach((x) => (x.textContent = n)));
    else if (what === 'tip') tipSheet(r.creator);
    else if (what === 'share') shareSheet(r, (n) => $$(`[data-sbar="${CSS.escape(r.id)}"] [data-scount]`, root).forEach((x) => (x.textContent = n)));
  });
}

// ---- Commentaires : panneau qui monte du bas ----------------------------------
export function commentsSheet(r, onChange) {
  let replyTo = null; // commentaire auquel on répond
  /** « @pseudo » devient un lien vers le profil s'il existe. */
  const linkify = (txt, cid) => esc(txt).replace(/@([\w.]+)/g, (m, h) => { const c = S.creatorByHandle('@' + h); return c && S.mentionAllowed(c.id, cid) ? `<a class="mention" href="#/c/${esc(c.id)}">@${esc(h)}</a>` : m; });
  const draw = () => {
    const all = S.comments(r.id).filter((c) => !S.commentHidden(c, r)); // filtre des commentaires (Paramètres)
    const tops = all.filter((c) => !c.replyTo);
    const repliesOf = (id) => all.filter((c) => c.replyTo === id).sort((a, b) => a.at.localeCompare(b.at));
    const can = S.isMine(r) || S.canReview(r); // le créateur peut toujours répondre sous sa recette
    const me = S.account()?.id;
    const one = (c, reply) => `<div class="cm ${reply ? 'reply' : ''}">
        <span class="cm-av" aria-hidden="true">${esc(initials(c.name))}</span>
        <div class="grow">
          <div class="cm-top"><b>${esc(c.name)}</b>${c.by === me ? ' <span class="badge mine">Toi</span>' : ''}${c.by === r.creator ? ' <span class="badge author">Auteur</span>' : ''} <span class="small muted">· ${ago(c.at)}</span></div>
          ${c.rating ? `<div class="stars small">${'★'.repeat(c.rating)}${'☆'.repeat(5 - c.rating)}</div>` : ''}
          <p ${c.kind === 'comment' ? 'data-notr' : ''}>${c.kind === 'comment' ? linkify(c.text, c.id) : esc(c.text)}</p>
          <div class="cm-acts">
            ${can && c.kind === 'comment' && !reply ? `<button class="linkbtn small muted" data-creply="${esc(c.id)}">Répondre</button>` : ''}
            ${c.by === me && c.kind === 'comment' ? `<button class="linkbtn small muted" data-cdel="${esc(c.id)}">Supprimer</button>` : ''}
            ${c.by !== me ? `<button class="linkbtn small muted" data-creport="${esc(c.id)}">Signaler</button>` : ''}
          </div>
        </div>
        ${c.kind === 'comment' ? `<button class="cm-like ${c.likes.includes(me || 'guest') ? 'on' : ''}" data-clike="${esc(c.id)}" aria-label="J’aime ce commentaire">${heartIcon(c.likes.includes(me || 'guest'), 18)}<span>${c.likes.length || ''}</span></button>` : ''}
      </div>`;
    const target = replyTo ? all.find((c) => c.id === replyTo) : null;
    const m = modal(`
      <div class="cs-head"><b>${all.length} commentaire${all.length > 1 ? 's' : ''}</b><button class="iconbtn flat" data-close aria-label="Fermer">✕</button></div>
      <div class="cs-list">
        ${tops.length ? tops.map((c) => one(c, false) + repliesOf(c.id).map((x) => one(x, true)).join('')).join('')
        : `<div class="empty" style="padding:28px 8px"><div class="big">${icon('comment', { size: 34 })}</div><p>Pas encore de commentaire.<br>Sois la première personne à donner ton avis !</p></div>`}
      </div>
      ${!S.loggedIn()
        ? `<a class="btn block" href="#/compte?next=${encodeURIComponent('#/r/' + r.id)}">Se connecter pour commenter</a>`
        : !S.parentalAllows('comments') ? `<p class="small muted center" style="margin:6px 0 0">${t('Les commentaires sont fermés par le contrôle parental.')}</p>`
        : !can ? `<p class="small muted center" style="margin:6px 0 0">${S.privacyOf(r.creator).reviews === 'nobody' ? 'Le créateur a désactivé les commentaires.' : 'Seules les personnes qui suivent ce créateur peuvent commenter.'}</p>`
        : `${target ? `<div class="cs-replying small"><span class="grow">Réponse à <b>${esc(target.name)}</b></span><button class="linkbtn small" data-cancel>Annuler</button></div>` : ''}
          <form class="cs-form" id="csf"><input class="in" name="t" maxlength="500" placeholder="${target ? 'Écrire ta réponse…' : 'Ajouter un commentaire… (@pseudo pour mentionner)'}" autocomplete="off" aria-label="Ajouter un commentaire"><button class="btn" aria-label="Envoyer">${icon('next', { size: 20 })}</button></form>`}`);
    m.querySelector('.sheet').classList.add('tall');
    const f = $('#csf', m);
    if (f) f.onsubmit = (e) => {
      e.preventDefault();
      const bad = S.unsafeText(f.t.value); if (bad) { toast(t(bad)); return; }
      if (!S.addComment(r.id, f.t.value, replyTo)) return;
      replyTo = null;
      draw();
      onChange?.(S.commentCount(r.id));
    };
    m.onclick = (e) => {
      if (e.target === m || e.target.closest('[data-close]')) { closeModal(); return; }
      if (e.target.closest('.mention')) { closeModal(); return; } // le lien ouvre le profil
      const crp = e.target.closest('[data-creport]');
      if (crp) { const c = S.comments(r.id).find((x) => x.id === crp.dataset.creport); import('./help.js').then((mod) => mod.reportSheet(null, `Commentaire de ${c?.name || '?'} sous « ${r.title} » : ${(c?.text || '').slice(0, 120)}`)); return; }
      const rp = e.target.closest('[data-creply]');
      if (rp) { replyTo = rp.dataset.creply; draw(); $('#csf input')?.focus(); return; }
      if (e.target.closest('[data-cancel]')) { replyTo = null; draw(); return; }
      const lk = e.target.closest('[data-clike]');
      if (lk) { S.toggleCommentLike(r.id, lk.dataset.clike); draw(); return; }
      const del = e.target.closest('[data-cdel]');
      if (del) { S.deleteComment(r.id, del.dataset.cdel); draw(); onChange?.(S.commentCount(r.id)); }
    };
  };
  draw();
}

// ---- Partage : choix de l'application ----------------------------------------
export function shareSheet(r, onChange) {
  if (!S.isMine(r) && S.privacyOf(r.creator).allowShare === false) { toast(t('Le créateur ne permet pas de partager ses recettes.')); return; }
  const c = S.creator(r.creator);
  const url = location.origin + location.pathname + '#/r/' + r.id;
  const text = `${r.title}${c ? ` — ${c.name}` : ''} sur Doumouni`;
  const enc = encodeURIComponent;
  const done = () => { S.addShare(r.id); onChange?.(S.shareCount(r.id)); };
  const m = modal(`
    <div class="cs-head"><b>Partager</b><button class="iconbtn flat" data-close aria-label="Fermer">✕</button></div>
    <div class="sh-card"><img src="${S.src(r.photo)}" alt=""><div class="grow"><b>${esc(r.title)}</b>${c ? `<div class="small muted">${esc(c.name)}</div>` : ''}</div></div>
    <div class="sh-grid">
      <button data-sh="copy"><span class="sh-ic">${icon('edit', { size: 22 })}</span>Copier le lien</button>
      <a data-sh="wa" href="https://wa.me/?text=${enc(text + ' ' + url)}" target="_blank" rel="noopener"><span class="sh-ic wa">${icon('comment', { size: 22 })}</span>WhatsApp</a>
      <a data-sh="sms" href="sms:?&body=${enc(text + ' ' + url)}"><span class="sh-ic">${icon('phone', { size: 22 })}</span>SMS</a>
      <a data-sh="mail" href="mailto:?subject=${enc(r.title)}&body=${enc(text + '\n' + url)}"><span class="sh-ic">${icon('share', { size: 22 })}</span>E-mail</a>
      ${navigator.share ? `<button data-sh="more"><span class="sh-ic">${icon('next', { size: 22 })}</span>Plus…</button>` : ''}
    </div>`);
  m.onclick = async (e) => {
    if (e.target === m || e.target.closest('[data-close]')) { closeModal(); return; }
    const b = e.target.closest('[data-sh]');
    if (!b) return;
    const k = b.dataset.sh;
    if (k === 'copy') {
      try { await navigator.clipboard.writeText(url); toast('Lien copié'); } catch { toast(url); }
      done(); closeModal();
    } else if (k === 'more') {
      try { await navigator.share({ title: r.title, text, url }); done(); closeModal(); } catch { /* annulé */ }
    } else { done(); setTimeout(closeModal, 200); } // WhatsApp, SMS, e-mail : le lien ouvre l'application
  };
}
