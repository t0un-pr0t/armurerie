// Travailleur du dressing 3D : construit les maillages hors du fil de la page. { n, quoi: 'tenue' | 'decor', ... } → { n, ... }
importScripts('/toun4me/atelier.js', '/toun4me/formes.js', '/toun4me/decor.js');
onmessage = (e) => {
  const { n, quoi, ...o } = e.data;
  try {
    const r = quoi === 'decor' ? self.Decor.construire() : self.Atelier.construire(o), t = [];
    for (const m of quoi === 'decor' ? [r.sol, r.alcove] : [r]) t.push(m.sommets, m.indices.buffer);
    postMessage({ n, r }, t);
  } catch (err) { postMessage({ n, erreur: String(err && err.message || err) }); }
};
