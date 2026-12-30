// Fonctions communes aux scripts de la page des personnages et de l'hôtel des ventes, chargées avant eux
'use strict';

const $ = (s) => document.querySelector(s);
// Instance : chaque adresse (/labase, /jcjh2) a sa propre liste de personnages. Une armurerie à part (window.APart, posé par
// nav.js) a sa propre API, sous sa racine.
const INSTANCE = window.APart?.nom || (() => { try { return decodeURIComponent(location.pathname.slice(1).replace(/\/$/, '')); } catch { return ''; } })() || 'labase';
const adresseApi = (url) => (window.APart ? window.APart.racine + url : `${url}${url.includes('?') ? '&' : '?'}instance=${encodeURIComponent(INSTANCE)}`);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (iso) => {
  if (!iso) return '—';
  const s = Math.round((Date.now() - new Date(iso)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return new Date(iso).toLocaleString('fr-FR');
};

async function api(method, url, body) {
  const res = await fetch(adresseApi(url), {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
  return data;
}
