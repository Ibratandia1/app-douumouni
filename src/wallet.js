// Porte-monnaie de jetons : acheter (simulé) et offrir à un créateur pour le soutenir.
import { loc } from './i18n.js';
import * as S from './store.js';
import { esc, $, toast, modal, closeModal, back } from './ui.js';
import { TOKENS, PACKS, packPrice, tok } from './tokens.js';
import { needAccount } from './account.js';

const SIM = '<div class="sim">🧪 Simulation : les prix ne sont pas encore fixés et aucun paiement n’est encaissé.</div>';

export function walletView(v) {
  if (!S.loggedIn()) {
    v.innerHTML = `<div class="top">${back('#/moi')}<h1>Mes jetons</h1></div>`;
    needAccount('Les jetons sont rattachés à ton compte.');
    return;
  }
  const draw = () => {
    const log = S.tokenLog();
    v.innerHTML = `
      <div class="top">${back('#/moi')}<h1>Mes jetons</h1></div>
      <div class="card center" style="background:linear-gradient(135deg,#fff3d6,#ffd98a);color:#5a3d00">
        <div style="font-size:2.6rem">${TOKENS.icon}</div>
        <div style="font-size:2rem;font-weight:800">${S.tokens()}</div>
        <div>${TOKENS.name}s disponibles</div>
      </div>

      <div class="section"><h2>À quoi servent les jetons ?</h2></div>
      <div class="card small stack">
        <div>💛 <b>Remercier un créateur</b> : offre-lui des jetons depuis sa page ou à la fin d'une recette.</div>
        <div>👩‍🍳 <b>Pour les créateurs</b> : les jetons reçus sont comptés sur leur profil (conversion en euros prévue plus tard).</div>
      </div>

      <div class="section"><h2>Acheter des jetons</h2></div>
      ${SIM}
      <div class="plans" style="margin-top:10px">${PACKS.map((p) => `
        <button class="plan ${p.best ? 'best' : ''}" data-pack="${p.id}">
          <div style="font-size:1.6rem">${TOKENS.icon}</div>
          <div class="grow"><b>${p.tokens} ${TOKENS.name}s</b>${p.bonus ? ` <span class="badge mine">+${p.bonus} offerts</span>` : ''}${p.best ? ' <span class="badge" style="background:var(--accent-soft);color:var(--accent)">Populaire</span>' : ''}</div>
          <div class="center"><div class="price" style="font-size:1rem">${packPrice(p)}</div></div>
        </button>`).join('')}</div>

      <div class="section"><h2>Historique</h2></div>
      ${log.length ? `<div class="card small">${log.slice(0, 30).map((l) => `
        <div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)">
          <span class="grow">${esc(l.label)}<br><span class="muted">${new Date(l.at).toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' })}</span></span>
          <b style="color:${l.delta > 0 ? 'var(--ok)' : 'var(--bad)'}">${l.delta > 0 ? '+' : ''}${l.delta}</b>
        </div>`).join('')}</div>` : '<p class="muted small">Aucun mouvement pour l’instant.</p>'}`;
  };
  v.addEventListener('click', (e) => {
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
