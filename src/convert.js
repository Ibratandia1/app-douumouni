// Convertisseur de cuisine (Paramètres → Outils de cuisine) :
// température °C/°F, poids, volumes, et tasses → grammes pour les ingrédients courants.
import { t, lang } from './i18n.js';
import { icon } from './icons.js';

// Unités de poids en grammes
const WEIGHT = [['g', 'g', 1], ['kg', 'kg', 1000], ['oz', 'oz', 28.3495], ['lb', 'lb (livre)', 453.592]];
// Unités de volume en millilitres (tasse de 250 ml, comme au Canada et en Afrique de l'Ouest)
const VOLUME = [['ml', 'ml', 1], ['cl', 'cl', 10], ['l', 'l', 1000], ['cc', 'c. à café', 5], ['cs', 'c. à soupe', 15], ['tasse', 'tasse (250 ml)', 250], ['floz', 'fl oz', 29.5735]];
// Poids d'une tasse de 250 ml, en grammes (valeurs moyennes)
const CUP = [
  ['farine', 'Farine', 130], ['sucre', 'Sucre', 210], ['glace', 'Sucre glace', 130], ['cassonade', 'Cassonade', 220],
  ['riz', 'Riz cru', 200], ['semoule', 'Couscous / semoule', 180], ['avoine', 'Flocons d’avoine', 95], ['cacao', 'Cacao en poudre', 90],
  ['beurre', 'Beurre', 230], ['huile', 'Huile', 230], ['lait', 'Lait', 255], ['eau', 'Eau', 250], ['miel', 'Miel', 350], ['sel', 'Sel fin', 300],
];
// Repères pour le four
const OVEN = [['Doux', 150, 300, '5'], ['Moyen', 180, 350, '6'], ['Chaud', 200, 400, '7'], ['Très chaud', 220, 425, '7-8'], ['Maximum', 240, 475, '8']];

const num = (n) => new Intl.NumberFormat(lang(), { maximumFractionDigits: n < 10 ? 2 : n < 100 ? 1 : 0 }).format(n);
const read = (el) => parseFloat(String(el.value).replace(',', '.'));
const opts = (list, sel) => list.map(([v, label]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${label}</option>`).join('');
const head = (ic, title) => `<div class="section set-h">${icon(ic, { size: 18 })}<h2>${title}</h2></div>`;

export function convertPage() {
  return `
    <p class="small muted set-note">Tape un nombre : le résultat s’affiche tout de suite.</p>
    ${head('sun', 'Température du four')}
    <div class="card set stack cv">
      <div class="cv-in"><input id="cvT" type="text" inputmode="decimal" value="180" aria-label="Température"><select id="cvTu" aria-label="Unité"><option value="c">°C</option><option value="f">°F</option></select></div>
      <div class="cv-out" id="cvTo" aria-live="polite"></div>
      <table class="cv-tab small"><thead><tr><th>Four</th><th>°C</th><th>°F</th><th>Th.</th></tr></thead>
        <tbody>${OVEN.map(([n, c, f, th]) => `<tr><td>${n}</td><td>${c}</td><td>${f}</td><td>${th}</td></tr>`).join('')}</tbody></table>
    </div>
    ${head('basket', 'Poids')}
    <div class="card set stack cv">
      <div class="cv-in"><input id="cvW" type="text" inputmode="decimal" value="500" aria-label="Poids"><select id="cvWu" aria-label="Unité">${opts(WEIGHT, 'g')}</select></div>
      <div class="cv-grid" id="cvWo" aria-live="polite"></div>
    </div>
    ${head('cup', 'Volume')}
    <div class="card set stack cv">
      <div class="cv-in"><input id="cvV" type="text" inputmode="decimal" value="1" aria-label="Volume"><select id="cvVu" aria-label="Unité">${opts(VOLUME, 'tasse')}</select></div>
      <div class="cv-grid" id="cvVo" aria-live="polite"></div>
    </div>
    ${head('plate', 'Tasses et cuillères en grammes')}
    <div class="card set stack cv">
      <select id="cvI" aria-label="Ingrédient">${opts(CUP, 'farine')}</select>
      <div class="cv-in"><input id="cvC" type="text" inputmode="decimal" value="1" aria-label="Quantité"><select id="cvCu" aria-label="Unité">${opts(VOLUME.filter(([v]) => ['tasse', 'cs', 'cc', 'ml'].includes(v)), 'tasse')}</select></div>
      <div class="cv-out" id="cvCo" aria-live="polite"></div>
      <p class="small muted" style="margin:0">Valeurs moyennes : le poids réel change un peu selon la façon de remplir la tasse.</p>
    </div>`;
}

export function bindConvert(v) {
  const $ = (id) => v.querySelector('#' + id);
  const cell = (val, label) => `<div class="cv-cell"><b>${val}</b><span>${t(label)}</span></div>`;
  const bad = `<span class="muted">${t('Tape un nombre')}</span>`;
  const temp = () => {
    const n = read($('cvT'));
    if (!Number.isFinite(n)) { $('cvTo').innerHTML = bad; return; }
    const c = $('cvTu').value === 'c' ? n : (n - 32) * 5 / 9;
    const f = $('cvTu').value === 'f' ? n : n * 9 / 5 + 32;
    $('cvTo').innerHTML = `<b>${num(Math.round(c))} °C</b> = <b>${num(Math.round(f))} °F</b>`;
  };
  const multi = (inp, unit, out, list) => () => {
    const n = read($(inp));
    if (!Number.isFinite(n)) { $(out).innerHTML = bad; return; }
    const base = n * list.find(([k]) => k === $(unit).value)[2];
    $(out).innerHTML = list.filter(([k]) => k !== $(unit).value).map(([, label, f]) => cell(num(base / f), label)).join('');
  };
  const cups = () => {
    const n = read($('cvC'));
    if (!Number.isFinite(n)) { $('cvCo').innerHTML = bad; return; }
    const ml = n * VOLUME.find(([k]) => k === $('cvCu').value)[2];
    const g = ml / 250 * CUP.find(([k]) => k === $('cvI').value)[2];
    $('cvCo').innerHTML = `<b>≈ ${num(g)} g</b>`;
  };
  const W = multi('cvW', 'cvWu', 'cvWo', WEIGHT);
  const V = multi('cvV', 'cvVu', 'cvVo', VOLUME);
  const run = () => { temp(); W(); V(); cups(); };
  v.querySelectorAll('.cv input, .cv select').forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', run));
  run();
}
