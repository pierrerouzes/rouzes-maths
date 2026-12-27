// Figures de la page « Curiosités » et de son annonce sur l'accueil.
{
const d = x => Math.abs(x - Math.round(x)), $ = i => document.getElementById(i), fr = (v, k) => v.toFixed(k).replace('.', ',');
// Somme des N premiers termes de a^n d(2^n x)
const S = (x, N, a = .5) => { let s = 0, c = 1; for (let n = 0; n < N; n++) { s += c * d(x); c *= a; x *= 2; } return s; };
const CLAIR = { fin: '#1f4470', fort: '#8b1a2f', axe: '#1a1f2b', txt: '#1a1f2b' }, NUIT = { fin: '#cfdbe8', fort: '#f0c9c4', axe: '#8fa0b5', txt: '#d5dde6' };

function toile(cv, dessin) {
  const go = () => { const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; const r = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * r); cv.height = Math.round(H * r); const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.lineJoin = 'round'; dessin(c, W, H); };
  new ResizeObserver(go).observe(cv); return go;
}
function courbe(c, f, X, Y, x0, x1, pas, coul, ep, al = 1) {
  c.beginPath(); const n = Math.ceil((X(x1) - X(x0)) / pas); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; c.lineTo(X(x), Y(f(x))); }
  c.globalAlpha = al; c.strokeStyle = coul; c.lineWidth = ep; c.stroke(); c.globalAlpha = 1;
}
// Graphe sur [0, 1] avec son axe ; hm : hauteur maximale
function repere(c, W, H, hm, P) {
  const g = 22, X = x => g + x * (W - 2 * g), Y = y => H - 34 - y / hm * (H - 48);
  c.strokeStyle = P.axe; c.lineWidth = 1; c.beginPath(); c.moveTo(X(0) - 12, Y(0)); c.lineTo(X(1) + 12, Y(0)); c.stroke();
  c.fillStyle = P.txt; c.font = "17px KaTeX_Main,'STIX Two Text',serif"; c.textAlign = 'center'; [[0, '0'], [.5, '0,5'], [1, '1']].forEach(([x, t]) => { c.beginPath(); c.moveTo(X(x), Y(0) - 4); c.lineTo(X(x), Y(0) + 4); c.stroke(); c.fillText(t, X(x), Y(0) + 24); });
  return [X, Y];
}

/* 1. Sommes partielles */
const so = $('cu-somme');
if (so) {
  const r = so.querySelector('input'), o = so.querySelector('output'), t = so.querySelector('.dit'), go = toile(so.querySelector('canvas'), (c, W, H) => {
    const N = +r.value, [X, Y] = repere(c, W, H, .72, CLAIR);
    for (let k = 1; k < N; k++) courbe(c, x => S(x, k), X, Y, 0, 1, .5, CLAIR.fin, 1, .3);
    if (N <= 6) courbe(c, x => d(2 ** (N - 1) * x) / 2 ** (N - 1), X, Y, 0, 1, .5, CLAIR.fin, 1.4, .8);
    courbe(c, x => S(x, N), X, Y, 0, 1, .5, CLAIR.fort, 2);
  });
  const maj = () => { const N = +r.value; Formules.note(o, String(N)); Formules.ecrit(t, N === 1 ? 'Un seul terme : la fonction $d$.' : `En grenat, la somme des $${N}$ premiers termes.` + (N <= 6 ? ' En bleu soutenu, le dernier terme ajouté.' : ' Les termes suivants changent la courbe de moins d’un centième.')); go(); };
  r.oninput = maj; maj();
}

/* 2. Zoom autour de x = 1/3 : z = 0, 1, 2… pour un grossissement 4^z */
const T3 = 1 / 3;
function vue(c, W, H, z, f, y0, P, voisines) {
  const q = 4 ** z, k = W * .94 * q, X = x => W * .03 + (x - T3) * k + W * .94 / 3, Y = y => (y0 === null ? H * .12 : H * .42) - (y - (y0 ?? 2 / 3)) * k, a = T3 - (W * .03 + W * .94 / 3) / k, b = T3 + (W * .97 - W * .94 / 3) / k;
  if (voisines) for (let n = 1; n <= 2 * z + 6; n++) { const e = n - 2 * z; if (e > -1) courbe(c, x => S(x, n), X, Y, a, b, .7, P.fin, 1, .34 * Math.min(1, e + 1)); }
  courbe(c, f, X, Y, a, b, .4, P.fort, voisines ? 1.5 : 1.9); c.fillStyle = P.txt; c.beginPath(); c.arc(X(T3), Y(f(T3)), 4, 0, 7); c.fill();
}
const Tz = z => x => S(x, Math.ceil(2 * z) + 22), calme = matchMedia('(prefers-reduced-motion: reduce)');
function zoom(boite, canevas, max) {
  let z = 0, but = 0, id = 0; const B = [...boite.querySelectorAll('[data-z]')], o = boite.querySelector('output'), go = canevas.map(([cv, f]) => toile(cv, (c, W, H) => f(c, W, H, z)));
  const dit = () => { Formules.ecrit(o, `Grossissement : $${(4 ** but).toLocaleString('fr-FR')}$`); B.forEach(b => b.disabled = +b.dataset.z > 0 ? but >= max : but <= 0); };
  const va = k => { but = Math.max(0, Math.min(max, but + k)); dit(); cancelAnimationFrame(id); const dep = z, t0 = performance.now(); const pas = t => { const u = calme.matches ? 1 : Math.min(1, Math.max(0, t - t0) / 1100), e = u * u * (3 - 2 * u); z = u === 1 ? but : dep + (but - dep) * e; go.forEach(g => g()); if (u < 1) id = requestAnimationFrame(pas); }; id = requestAnimationFrame(pas); };
  B.forEach(b => b.onclick = () => va(+b.dataset.z)); dit();
}
const zo = $('cu-zoom');
if (zo) { const [p, t] = zo.querySelectorAll('canvas'), par = x => 2 * x * (1 - x); zoom(zo, [[p, (c, W, H, z) => vue(c, W, H, z, par, par(T3), CLAIR)], [t, (c, W, H, z) => vue(c, W, H, z, Tz(z), null, CLAIR, 1)]], 8); }
document.querySelectorAll('.une2').forEach(un => zoom(un, [[un.querySelector('canvas'), (c, W, H, z) => vue(c, W, H, z, Tz(z), null, NUIT, 1)]], 8));

/* 3. De la parabole à T */
const ca = $('cu-a');
if (ca) {
  const r = ca.querySelector('input'), o = ca.querySelector('output'), t = ca.querySelector('.dit'), go = toile(ca.querySelector('canvas'), (c, W, H) => { const a = +r.value, [X, Y] = repere(c, W, H, .9, CLAIR); if (Math.abs(a - .25) > .001) courbe(c, x => 2 * x * (1 - x), X, Y, 0, 1, 1, CLAIR.fin, 1, .4); courbe(c, x => S(x, 40, a), X, Y, 0, 1, .4, CLAIR.fort, 1.8); });
  const maj = () => { const a = +r.value; Formules.note(o, fr(a, 2)); Formules.ecrit(t, a < .245 ? 'Points anguleux tournés vers le haut, en $\\frac12$, $\\frac14$, $\\frac34$…' : a < .255 ? 'Une parabole, parfaitement lisse.' : a < .495 ? 'Des creux pointus apparaissent en $\\frac12$, $\\frac14$, $\\frac34$… En bleu, la parabole.' : a < .505 ? 'La fonction $T$ : plus aucune tangente, nulle part.' : 'Encore plus rugueuse : toujours continue, toujours dérivable nulle part.'); go(); };
  r.oninput = maj; maj();
}

/* Gravures des sujets à venir et bouton « Copier » */
document.querySelectorAll('[data-carte]').forEach(cv => new ResizeObserver(() => Gravure.dessine(cv, cv.dataset.carte, { a: 1.2, k: (W, H) => H * .46 })).observe(cv));
document.querySelectorAll('[data-copie]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.parentNode.querySelector('code').textContent); b.textContent = 'Copié'; } catch { b.textContent = 'Sélectionne le texte'; } setTimeout(() => b.textContent = 'Copier', 2000); });
}
