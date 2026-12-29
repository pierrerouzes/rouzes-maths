// Décompte des visites par GoatCounter (sans cookie). L'adresse du compteur est dans l'attribut data-compteur, posé par construire.js (réglage « visites »).
// Pour ne pas compter ses propres visites : ouvrir une fois https://rouzes-maths.fr/#ne-pas-compter dans son navigateur ; #compter pour revenir en arrière.
{
const adresse = document.currentScript.dataset.compteur, cle = 'ne-pas-compter';
const envoi = () => {
  let exclu = false;
  try {
    if (location.hash === '#ne-pas-compter') localStorage.setItem(cle, '1');
    if (location.hash === '#compter') localStorage.removeItem(cle);
    // Lien « disable for this browser » des réglages de GoatCounter : un clic exclut, un second rétablit
    if (location.hash === '#toggle-goatcounter') localStorage.getItem(cle) ? localStorage.removeItem(cle) : localStorage.setItem(cle, '1');
    exclu = localStorage.getItem(cle) === '1';
  } catch { /* stockage refusé par le navigateur : la visite est comptée */ }
  if (exclu || !/^(www\.)?rouzes-maths\.fr$/.test(location.hostname) || navigator.webdriver || window !== window.parent) return;
  const dehors = document.referrer && new URL(document.referrer).hostname !== location.hostname ? document.referrer : '';
  const u = adresse + '?' + new URLSearchParams({ p: location.pathname.replace(/index\.html$/, ''), t: document.title, r: dehors, s: [screen.width, screen.height, devicePixelRatio || 1].join(','), q: location.search, rnd: Math.random().toString(36).slice(2, 8) });
  if (!navigator.sendBeacon?.(u)) new Image().src = u;
};
// Une page préparée d'avance par le navigateur n'est comptée que si elle est vraiment affichée
if (document.visibilityState === 'visible') envoi();
else document.addEventListener('visibilitychange', function vu() { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', vu); envoi(); } });
}
