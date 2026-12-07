// Illustrations des recettes d'exemple (dessinées par le code, en SVG).
// Les vraies recettes publiées utilisent les photos envoyées par les créateurs.

const TABLES = [
  ['#e9d7c0', '#c9a27e'], // bois clair
  ['#d9e4dc', '#9fb8a6'], // nappe verte
  ['#f1dfd6', '#d29c86'], // terre cuite
  ['#dfe3ea', '#a7b0c0'], // ardoise claire
  ['#f3e9c9', '#d7bf78'], // lin
];

/**
 * @param {string[]} emojis  1 à 3 emojis posés dans l'assiette
 * @param {object} o  { table: 0-4, plate: bool, pan: bool, bowl: bool }
 */
export function illus(emojis, o = {}) {
  const [a, b] = TABLES[(o.table ?? 0) % TABLES.length];
  const list = [].concat(emojis);
  const pos = list.length === 1 ? [[200, 158, 110]] : list.length === 2 ? [[160, 160, 82], [244, 156, 82]] : [[140, 168, 70], [210, 128, 70], [270, 176, 70]];
  const vessel = o.pan
    ? `<ellipse cx="200" cy="160" rx="132" ry="96" fill="#2f3237"/><ellipse cx="200" cy="154" rx="118" ry="84" fill="#45494f"/><rect x="318" y="146" width="80" height="18" rx="9" fill="#2f3237"/>`
    : o.bowl
      ? `<ellipse cx="200" cy="168" rx="120" ry="86" fill="#ffffff" opacity=".95"/><ellipse cx="200" cy="160" rx="100" ry="68" fill="#f4efe8"/>`
      : `<ellipse cx="200" cy="170" rx="136" ry="92" fill="#000" opacity=".08"/><ellipse cx="200" cy="160" rx="132" ry="90" fill="#fff"/><ellipse cx="200" cy="160" rx="104" ry="70" fill="#f7f4ef"/>`;
  const food = list
    .map((e, i) => `<text x="${pos[i][0]}" y="${pos[i][1]}" font-size="${pos[i][2]}" text-anchor="middle" dominant-baseline="central">${e}</text>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><radialGradient id="g" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><rect width="400" height="300" fill="url(#g)"/>${vessel}${food}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Avatar rond avec initiales. */
export function avatar(name, color) {
  const ini = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${color}"/><text x="50" y="54" font-family="system-ui,sans-serif" font-size="40" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="middle">${ini}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
