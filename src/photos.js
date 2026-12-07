// Photos des recettes publiées : rangées dans IndexedDB (fait pour les fichiers lourds),
// pas dans le stockage principal (limité à ~5 Mo et réécrit à chaque petite action).
// Une recette ne garde qu'une référence « idb:<id> » ; src() la transforme en adresse d'image.
// Si IndexedDB n'existe pas (rare), on garde l'image telle quelle (data:…) : tout marche quand même.

const DB = 'doumouni-photos';
const STORE = 'photos';
const urls = new Map(); // id → URL d'objet prête à afficher
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
      setTimeout(() => resolve(null), 2500); // certains Safari ne répondent jamais : on continue sans base de photos
    } catch { resolve(null); }
  });
  return dbp;
}
const tx = async (mode, fn) => {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(r?.result ?? true);
    t.onerror = () => resolve(null);
    t.onabort = () => resolve(null);
  });
};

const dataUrlToBlob = (u) => {
  const [head, b64] = u.split(',');
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: head.slice(5, head.indexOf(';')) || 'image/jpeg' });
};

/** Enregistre une photo (Blob ou data:…) ; renvoie « idb:<id> », ou l'image elle-même en secours. */
export async function putPhoto(img) {
  const blob = typeof img === 'string' ? dataUrlToBlob(img) : img;
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const ok = await tx('readwrite', (s) => s.put(blob, id));
  if (!ok) return typeof img === 'string' ? img : await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
  urls.set(id, URL.createObjectURL(blob));
  return 'idb:' + id;
}

/** Enregistre une vidéo courte (Blob) : même rangement que les photos, renvoie « idb:<id> » (ou null si impossible). */
export async function putVideo(blob) {
  const ref = await putPhoto(blob);
  return ref.startsWith('idb:') ? ref : null; // sans IndexedDB, une vidéo est trop lourde pour être gardée
}

/** Adresse affichable d'une photo (référence idb:, data: ou illustration). */
export function src(p) {
  if (!p || !p.startsWith('idb:')) return p || '';
  return urls.get(p.slice(4)) || 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#ddd"/></svg>');
}

/** Au démarrage : charge les photos en mémoire d'affichage. */
export async function loadPhotos() {
  const db = await open();
  if (!db) return;
  await new Promise((resolve) => {
    const t = db.transaction(STORE, 'readonly');
    const req = t.objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return resolve();
      urls.set(c.key, URL.createObjectURL(c.value));
      c.continue();
    };
    req.onerror = () => resolve();
  });
}

/** Supprime les photos qui ne sont plus utilisées par aucune recette ni brouillon. */
export async function cleanPhotos(usedRefs) {
  const used = new Set([...usedRefs].filter((p) => p?.startsWith('idb:')).map((p) => p.slice(4)));
  const gone = [...urls.keys()].filter((id) => !used.has(id));
  if (!gone.length) return 0;
  await tx('readwrite', (s) => gone.forEach((id) => s.delete(id)));
  gone.forEach((id) => { URL.revokeObjectURL(urls.get(id)); urls.delete(id); });
  return gone.length;
}

export async function clearPhotos() {
  await tx('readwrite', (s) => s.clear());
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls.clear();
}

/** Place utilisée sur l'appareil : { photos: {n, bytes}, videos: {n, bytes} }. */
export async function mediaStats() {
  const out = { photos: { n: 0, bytes: 0 }, videos: { n: 0, bytes: 0 } };
  const db = await open();
  if (!db) return out;
  await new Promise((resolve) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return resolve();
      const b = c.value;
      const k = (b.type || '').startsWith('video/') ? out.videos : out.photos;
      k.n++; k.bytes += b.size || 0;
      c.continue();
    };
    req.onerror = () => resolve();
  });
  return out;
}
