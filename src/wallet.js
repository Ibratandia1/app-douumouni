// Porte-monnaie de jetons : acheter (simulé) et offrir à un créateur pour le soutenir.
import { loc } from './i18n.js';
import * as S from './store.js';
import { esc, $, toast, modal, closeModal, back } from './ui.js';
import { TOKENS, PACKS, packPrice, tok } from './tokens.js';
import { needAccount } from './account.js';
import { icon } from './icons.js';

const SIM = '<div class="sim">🧪 Simulation : les prix ne sont pas encore fixés et aucun paiement n’est encaissé.</div>';

export function walletView(v) {
  if (!S.loggedIn()) {
    v.innerHTML = `<div class="top">${back('#/moi')}<h1>Mes jetons</h1></div>`;
    needAccount('Les jetons sont rattachés à ton compte.');
    return;
  }
  let all = false; // historique complet ou 8 derniers
  const draw = () => {
    const log = S.tokenLog();
    const given = log.filter((l) => l.delta < 0).reduce((n, l) => n - l.delta, 0);
    const mine = S.meId();
    const when = (at) => new Date(at).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    v.innerHTML = `
      <div class="top">${back('#/moi')}<h1>Mes jetons</h1></div>
      <div class="card wl-hero">
        <span class="wl-coin">${TOKENS.icon}</span>
        <div class="wl-bal">${S.tokens()}</div>
        <div class="wl-sub">${TOKENS.name}s disponibles</div>
        <div class="wl-stats">
          <div><b>${given}</b><span>offerts</span></div>
          ${mine ? `<div><b>${S.earnings(mine)}</b><span>reçus</span></div>` : ''}
        </div>
      </div>

      <div class="section"><h2>Comment ça marche</h2></div>
      <div class="wl-steps">
        <div class="wl-step"><span class="wl-n">1</span><b>Recharge</b><span>Choisis un pack ci-dessous.</span></div>
        <div class="wl-step"><span class="wl-n">2</span><b>Offre</b><span>Sur une recette ou la page d’un créateur.</span></div>
        <div class="wl-step"><span class="wl-n">3</span><b>Il reçoit</b><span>Tes jetons l’aident à publier plus.</span></div>
      </div>
      <a class="btn soft block wl-find" href="#/fil">${icon('heart', { size: 18 })}<span>Trouver un créateur à soutenir</span></a>

      <div class="section"><h2>Recharger</h2></div>
      ${SIM}
      <div class="wl-packs">${PACKS.map((p) => `
        <button class="wl-pack ${p.best ? 'best' : ''}" data-pack="${p.id}">
          ${p.best ? '<span class="wl-pop">Populaire</span>' : ''}
          <span class="wl-pc">${TOKENS.icon}</span>
          <b class="wl-pn">${p.tokens}</b>
          <span class="wl-pl">${TOKENS.name}s</span>
          ${p.bonus ? `<span class="wl-bonus">+${p.bonus} offerts</span>` : '<span class="wl-bonus none"></span>'}
          <span class="wl-price">${packPrice(p)}</span>
        </button>`).join('')}</div>

      <div class="section"><h2>Historique</h2></div>
      ${log.length ? `<div class="card wl-log">${log.slice(0, all ? 60 : 8).map((l) => `
        <div class="wl-row">
          <span class="wl-ic ${l.delta > 0 ? 'in' : 'out'}">${l.delta > 0 ? '+' : '−'}</span>
          <span class="grow"><span class="wl-lbl">${esc(l.label)}</span><span class="wl-when">${when(l.at)}</span></span>
          <b class="wl-d ${l.delta > 0 ? 'in' : ''}">${l.delta > 0 ? '+' : '−'}${Math.abs(l.delta)}</b>
        </div>`).join('')}
        ${log.length > 8 ? `<button class="wl-more" data-all>${all ? 'Voir moins' : 'Tout voir'}</button>` : ''}</div>`
        : '<div class="card wl-empty small muted">Aucun mouvement pour l’instant. Tes achats et tes cadeaux apparaîtront ici.</div>'}`;
  };
  v.addEventListener('click', (e) => {
    if (e.target.closest('[data-all]')) { all = !all; draw(); return; }
    const b = e.target.closest('[data-pack]');
    if (!b) return;
    const p = PACKS.find((x) => x.id === b.dataset.pack);
    modal(`<h2>Pack ${p.tokens} ${TOKENS.name}s</h2>
      <p><b style="font-size:1.4rem">${packPrice(p)}</b>${p.bonus ? ` · +${p.bonus} offerts` : ''}</p>
      ${SIM}
      <p class="small muted">Dans la version publiée, le paiement passera par Google Play ou un prestataire sécurisé.</p>
      <div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="ok">Simuler l'achat</button></div>`);
    $('#ok').onclick = () => {
      S.buyTokens(p);
      closeModal();
      toast(`+${tok(p.tokens + (p.bonus || 0))} ${TOKENS.icon}`);
      draw();
    };
  });
  draw();
}

/** Fenêtre « Offrir des jetons » à un créateur. */
export function tipSheet(cid) {
  const c = S.creator(cid);
  if (!c || !needAccount(`Crée un compte pour offrir des jetons à ${c?.name || 'ce créateur'}.`)) return;
  let n = TOKENS.tips[1];
  let msg = '';
  const first = c.name.split(' ')[0];
  const draw = () => {
    const have = S.tokens();
    const recent = S.tipsOf(cid).slice(0, 3);
    const eur = TOKENS.pricePerToken != null ? ` ≈ ${(n * TOKENS.pricePerToken).toFixed(2).replace('.', ',')} €` : '';
    const m = modal(`
      <div class="cs-head"><b>Offrir des jetons</b><button class="iconbtn flat" data-close aria-label="Fermer">✕</button></div>
      <div class="tip-who"><img src="${c.avatar}" alt=""><div><b>${esc(c.name)}</b><div class="small muted">Ton soutien l'aide à publier de nouvelles recettes.</div></div></div>
      <div class="tip-amounts">${TOKENS.tips.map((a) => `<button data-n="${a}" class="${a === n ? 'on' : ''}" ${a > have ? 'disabled' : ''}><span class="tip-coin">${TOKENS.icon}</span><b>${a}</b></button>`).join('')}</div>
      <input class="in" id="tipmsg" maxlength="140" value="${esc(msg)}" placeholder="Un petit mot (facultatif) : merci pour la recette !" aria-label="Un petit mot">
      <div class="tip-bal small muted">Ton porte-monnaie : <b>${tok(have)}</b>${eur ? ` · ${tok(n)}${eur}` : ''}</div>
      ${have >= n ? `<button class="btn block tip-go" id="ok">Offrir ${tok(n)} à ${esc(first)}</button>`
        : `<a class="btn block" href="#/jetons">Recharger mes jetons</a>`}
      ${recent.length ? `<div class="tip-recent"><div class="small muted">Derniers soutiens</div>${recent.map((t) => `<div class="row small"><b class="grow">${esc(t.name)}</b><span>${TOKENS.icon} ${t.n}</span></div>${t.msg ? `<div class="small muted" data-notr>« ${esc(t.msg)} »</div>` : ''}`).join('')}</div>` : ''}`);
    m.querySelector('.sheet').classList.add('tipsheet');
    m.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => { msg = $('#tipmsg', m).value; n = +b.dataset.n; draw(); }));
    const ok = $('#ok', m);
    if (ok) ok.onclick = () => {
      msg = $('#tipmsg', m).value;
      if (!S.giveTokens(cid, n, msg)) return;
      celebrate(m.querySelector('.sheet'));
      setTimeout(() => { closeModal(); toast(`Merci ! ${tok(n)} offerts à ${first} ${TOKENS.icon}`); }, 1100);
    };
  };
  draw();
}

/** Petite pluie de jetons quand on offre. */
function celebrate(box) {
  if (!box) return;
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    s.className = 'coin-fly';
    s.textContent = TOKENS.icon;
    s.style.left = 10 + Math.random() * 80 + '%';
    s.style.animationDelay = Math.random() * 0.3 + 's';
    box.appendChild(s);
  }
}

/** Fenêtre « Débloquer cette recette avec des jetons ». */
export function unlockSheet(r, done) {
  if (!needAccount('Crée un compte pour utiliser des jetons.')) return;
  const have = S.tokens();
  const m = modal(`<h2>Débloquer « ${esc(r.title)} »</h2>
    <p>Coût : <b>${tok(TOKENS.unlockCost)}</b> · tu as <b>${tok(have)}</b>.</p>
    <p class="small muted">La recette reste débloquée pour toujours sur ton compte. Les jetons vont au créateur.</p>
    ${have >= TOKENS.unlockCost
      ? `<div class="two"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="ok">Débloquer</button></div>`
      : `<a class="btn block" href="#/jetons">Recharger mes jetons</a><button class="btn ghost block" style="margin-top:8px" data-close>Annuler</button>`}`);
  const ok = $('#ok', m);
  if (ok) ok.onclick = () => {
    if (S.unlockWithTokens(r.id)) { closeModal(); toast('Recette débloquée 🔓'); done?.(); }
  };
}
