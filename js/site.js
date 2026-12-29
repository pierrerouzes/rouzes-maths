// Comportement des pages. Le texte est déjà dans le HTML : ce fichier ajoute les figures, les corrigés à ouvrir et les calculs.
{
const $ = i => document.getElementById(i), n = (v, d = 1) => v.toFixed(d).replace('.', ',');

/* Menu et gravures */
$('men').onclick = () => $('men').setAttribute('aria-expanded', $('nav').classList.toggle('o'));
// En descendant, l'en-tête s'efface ; il revient, plus petit, dès qu'on remonte ou qu'on y entre au clavier
{ const t = document.querySelector('.tete'), B = document.body.classList; let y0 = scrollY;
  const etat = (petit, cache) => { t.classList.toggle('petit', petit); t.classList.toggle('cache', cache); B.toggle('menu-la', petit && !cache); };
  addEventListener('scroll', () => { const y = Math.max(0, scrollY), d = y - y0; if ($('nav').classList.contains('o')) { y0 = y; return; } if (y < 130) etat(y > 70 && t.classList.contains('petit'), false); else if (Math.abs(d) > 6) etat(true, d > 0 && !t.contains(document.activeElement)); if (Math.abs(d) > 6) y0 = y; }, { passive: true });
  t.addEventListener('focusin', () => etat(t.classList.contains('petit'), false)); }
document.querySelectorAll('[data-fond]').forEach(z => Gravure.fond(z, z.dataset.fond, !!z.closest('.part')));
document.querySelectorAll('[data-art]').forEach(Gravure.vignette);

/* Surface |Γ(z)|, tracée au trait comme sur une planche gravée */
const LZ = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
function gammaMod(x, y) {
  if (x < .5) { // |Γ(z)Γ(1−z)| = π/|sin πz|
    const s = Math.hypot(Math.sin(Math.PI * x) * Math.cosh(Math.PI * y), Math.cos(Math.PI * x) * Math.sinh(Math.PI * y)); return s < 1e-9 ? 1e9 : Math.PI / (s * gammaMod(1 - x, -y));
  }
  x -= 1; let a = .99999999999980993, b = 0; LZ.forEach((c, i) => { const u = x + i + 1, q = u * u + y * y; a += c * u / q; b -= c * y / q; });
  const t = x + 7.5, r = Math.log(Math.hypot(t, y)), th = Math.atan2(y, t); return Math.sqrt(2 * Math.PI) * Math.exp((x + .5) * r - y * th - t) * Math.hypot(a, b);
}
if ($('gam')) {
  const cv = $('gam'), c = cv.getContext('2d'), HM = 5, X0 = -4.5, X1 = 4, Y1 = 2.5, st = .125, nx = Math.round((X1 - X0) / st), ny = Math.round(2 * Y1 / st), Z = [];
  for (let i = 0; i <= nx; i++) { Z[i] = []; for (let j = 0; j <= ny; j++) Z[i][j] = Math.min(HM, gammaMod(X0 + i * st, -Y1 + j * st)); }
  let az = -.62, el = .5;
  function draw() {
    const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } else if (cv.height !== Math.round(H * d)) cv.height = Math.round(H * d);
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = 'round';
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), k = Math.min(W / 10.4, H / 9.1), ox = W / 2, oy = H * .62;
    const P = (x, y, z) => [ox + k * (x * ca - y * sa), oy + k * ((x * sa + y * ca) * se - z * ce * .92)], dep = (x, y) => x * sa + y * ca, q = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) q.push([dep(X0 + (i + .5) * st, -Y1 + (j + .5) * st), i, j]);
    q.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of q) {
      const x = X0 + i * st, y = -Y1 + j * st, a = Z[i][j], b = Z[i + 1][j], e = Z[i + 1][j + 1], f = Z[i][j + 1], p = P(x, y, a), r = P(x + st, y, b), s = P(x + st, y + st, e), t = P(x, y + st, f), haut = a >= HM && b >= HM && e >= HM && f >= HM;
      const gx = (b + e - a - f) / (2 * st), gy = (f + e - a - b) / (2 * st), l = (.45 * gx - .5 * gy + .9) / Math.sqrt(1 + gx * gx + gy * gy), v = Math.max(0, Math.min(1, .5 + .5 * l));
      const C = haut ? [139, 26, 47] : [Math.round(150 + 102 * v), Math.round(170 + 82 * v), Math.round(192 + 58 * v)];
      c.fillStyle = c.strokeStyle = `rgb(${C})`; c.lineWidth = .7; c.beginPath(); c.moveTo(...p); c.lineTo(...r); c.lineTo(...s); c.lineTo(...t); c.closePath(); c.fill(); c.stroke();
      if (!haut) { // une ligne de coordonnées sur deux
        c.strokeStyle = '#13233a'; c.lineWidth = .5; c.beginPath(); if (j % 2 === 0) { c.moveTo(...p); c.lineTo(...r); } else { c.moveTo(...t); c.lineTo(...s); } if (i % 2 === 0) { c.moveTo(...p); c.lineTo(...t); } else { c.moveTo(...r); c.lineTo(...s); } c.stroke();
      }
    }
    // tranches : les deux bords tournés vers le lecteur
    const bord = pts => { c.beginPath(); pts.forEach(([x, y, z], i) => c[i ? 'lineTo' : 'moveTo'](...P(x, y, z))); const [a, b] = [pts[pts.length - 1], pts[0]]; c.lineTo(...P(a[0], a[1], -.35)); c.lineTo(...P(b[0], b[1], -.35)); c.closePath(); c.fillStyle = '#dfe5e9'; c.fill(); c.strokeStyle = '#13233a'; c.lineWidth = .9; c.stroke(); };
    const I = [...Array(nx + 1).keys()], J = [...Array(ny + 1).keys()], jb = ca > 0 ? ny : 0, ib = sa > 0 ? nx : 0; bord(I.map(i => [X0 + i * st, -Y1 + jb * st, Z[i][jb]])); bord(J.map(j => [X0 + ib * st, -Y1 + j * st, Z[ib][j]]));
    c.fillStyle = '#1a1f2b'; c.font = '16px KaTeX_Main,serif'; c.textAlign = 'center'; for (let x = -4; x <= 3; x++) { const [u, w] = P(x, (-Y1 + jb * st) * 1.12, -.35); c.fillText(String(x).replace('-', '−'), u, w + 14); }
  }
  let gl; cv.onpointerdown = e => { gl = [e.clientX, e.clientY, az, el]; cv.setPointerCapture(e.pointerId); }; let at = 0; const plus = () => { if (!at) at = requestAnimationFrame(() => { at = 0; draw(); }); };
  cv.onpointermove = e => { if (!gl) return; az = gl[2] - (e.clientX - gl[0]) * .007; el = Math.max(.2, Math.min(1.3, gl[3] + (e.clientY - gl[1]) * .005)); plus(); }; cv.onpointerup = cv.onpointercancel = () => gl = null;
  cv.onkeydown = e => { const k = { ArrowLeft: .1, ArrowRight: -.1 }[e.key]; if (k) { az += k; plus(); e.preventDefault(); } };
  new ResizeObserver(draw).observe(cv);
}

/* Une formule tient sur une seule ligne : on la réduit un peu quand la place manque, sinon elle défile */
const cale = () => document.querySelectorAll('main .m:not(#gal .m)').forEach(m => { if (!m.clientWidth) return; m.style.fontSize = ''; const f = parseFloat(getComputedStyle(m).fontSize), r = m.clientWidth / m.scrollWidth; if (r < 1) m.style.fontSize = Math.max(13, f * r * .98) + 'px'; });
cale(); document.fonts?.ready.then(cale); let lar = innerWidth; addEventListener('resize', () => { if (innerWidth !== lar) { lar = innerWidth; cale(); } }); addEventListener('toggle', e => { if (e.target.querySelector?.('.m')) cale(); }, true); new MutationObserver(cale).observe($('sea') || document.createElement('i'), { childList: true, subtree: true });

/* Accueil : galerie de portraits, une fiche visible à la fois */
if ($('gal')) {
  const F = [...document.querySelectorAll('#gal article')], B = [...document.querySelectorAll('#vig button')];
  const vis = i => { F.forEach((f, k) => f.hidden = k !== i); B.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const m = F[i].querySelector('.m'); m.style.fontSize = ''; const r = m.clientWidth / m.scrollWidth; if (r < 1) m.style.fontSize = Math.max(15, parseFloat(getComputedStyle(m).fontSize) * r * .98) + 'px'; };
  B.forEach((b, i) => b.onclick = () => vis(i)); vis(Math.max(0, F.findIndex(f => !f.hidden))); document.fonts?.ready.then(() => vis(B.findIndex(b => b.getAttribute('aria-pressed') === 'true')));
}

/* Figures sur les limites */
if ($('f0')) Site.figure($('f0'), 'ell', { nu: 1, poi: .72 });
document.querySelectorAll('[data-figure]').forEach(z => Site.figure(z, z.dataset.figure));

/* Figures de CPGE et d'agrégation */
function trace(el, o) {
  const id = el.id + '-r'; el.innerHTML = `<svg role="img" aria-label="${o.nom}"></svg><label for="${id}"><i>n</i><input type="range" id="${id}" min="${o.min}" max="${o.max}" value="${o.v}"><output></output></label>`; const s = el.querySelector('svg'), r = el.querySelector('input');
  const dr = () => { const W = s.clientWidth, H = s.clientHeight; if (!W) return; const [x0, x1] = o.x, [y0, y1] = o.y, X = x => 34 + (x - x0) / (x1 - x0) * (W - 50), Y = y => H - 24 - (y - y0) / (y1 - y0) * (H - 40), k = +r.value;
    const p = f => { let d = '', on = 0; for (let i = 0; i <= 500; i++) { const x = x0 + (x1 - x0) * i / 500, y = f(x), v = y > y0 - .6 && y < y1 + .6; if (v) d += (on ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1); on = v; } return d; };
    s.innerHTML = `<path class="ax" d="M${X(x0)} ${Y(0)}H${W - 6}M${X(0)} ${H - 6}V6"/>${o.tx.map(([x, t]) => `<path class="ax" d="M${X(x)} ${Y(0) - 4}v8"/><text x="${X(x) - (o.fan ? 7 : 0)}" y="${Y(0) + 22}" text-anchor="${o.fan ? 'end' : 'middle'}">${Formules.svg(t)}</text>`).join('')}${o.fan ? o.fan(k).map(g => `<path class="cb" opacity=".22" d="${p(g)}"/>`).join('') : ''}<path class="cb" d="${p(o.f)}"/><path class="in" d="${p(o.g(k))}"/>`; Formules.note(el.querySelector('output'), String(k)); o.dit && o.dit(k); };
  r.oninput = dr; new ResizeObserver(dr).observe(s); dr();
}
const taylor = k => x => { let t = x, u = x; for (let i = 1; i <= k; i++) { t *= -x * x / ((2 * i) * (2 * i + 1)); u += t; } return u; }, pi = Math.PI;
if ($('tay')) trace($('tay'), { nom: 'La fonction sinus et ses polynômes de Taylor', min: 0, max: 12, v: 4, x: [-13, 13], y: [-2.6, 2.6], tx: [[-3 * pi, '−3π'], [-pi, '−π'], [pi, 'π'], [3 * pi, '3π']], f: Math.sin, g: taylor, fan: k => Array.from({ length: k }, (_, i) => taylor(i)), dit: k => { let x = 0; const g = taylor(k); while (x < 13 && Math.abs(g(x) - Math.sin(x)) < .05) x += .01; Formules.ecrit($('dtay'), x >= 13 ? `Avec le degré $${2 * k + 1}$, on ne distingue plus les deux courbes sur le dessin.` : `Avec le degré $${2 * k + 1}$, l’écart reste inférieur à $0,05$ jusqu’à $x\\approx${n(x)}$.`); } });
const LF = [0]; for (let i = 1; i < 200; i++) LF[i] = LF[i - 1] + Math.log(i);
const abs = x => Math.abs(2 * x - 1), bern = N => x => { if (x <= 0 || x >= 1) return 1; let s = 0; for (let k = 0; k <= N; k++) s += abs(k / N) * Math.exp(LF[N] - LF[k] - LF[N - k] + k * Math.log(x) + (N - k) * Math.log(1 - x)); return s; };
if ($('ber')) trace($('ber'), { nom: 'La fonction |2x − 1| et son polynôme de Bernstein', min: 1, max: 100, v: 12, x: [0, 1], y: [0, 1.05], tx: [[.5, '½'], [1, '1']], f: abs, g: bern });

/* Exercices : filtre par difficulté, corrigés mis en forme à l'ouverture */
// Une formule en ligne plus large que l'écran défile seule
const large = z => z.querySelectorAll('.katex').forEach(k => { const b = k.closest('p,li,td,div').clientWidth; if (!k.closest('.katex-display') && [...k.querySelectorAll('.base')].some(x => x.offsetWidth > b)) k.classList.add('large'); });
{ const z = document.querySelector('.dvt'); if (z) { large(z); document.fonts?.ready.then(() => large(z)); } }
// Formule longue : la ponctuation entre dans la formule (voir construire.js)
const colle = (t, f) => f && t.length >= 24 ? [t + f.replace(/^(?:&nbsp;|\u00a0| )/, '\\ ').replace(/[;:?!]/g, '\\text{$&}'), ''] : [t, f || ''];
const tex = s => s.replace(/\\\((.*?)\\\)([.,;)]+|(?:&nbsp;|\u00a0| )[;:?!](?=\s|<|$))?|\\\[(.*?)\\\]/gs, (m, a, f, b) => { if (a !== undefined) [a, f] = colle(a, f); const h = katex.renderToString((a ?? b).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), { displayMode: b !== undefined, throwOnError: false, strict: false }); return f ? `<span class="nb">${h}${f.replace(/^ /, '&nbsp;')}</span>` : h; });
// Bouton « Copier le lien » d'un exercice, et impression des énoncés seuls
const copie = (b, url) => { const t = b.textContent; b.onclick = () => navigator.clipboard.writeText(url()).then(() => { b.textContent = 'Lien copié'; setTimeout(() => b.textContent = t, 1800); }, () => prompt('Lien à copier :', url())); };
const lier = (x, url) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lien'; b.textContent = 'Copier le lien'; b.setAttribute('aria-label', `Copier le lien de l’exercice ${x.querySelector('h3').textContent.split('.')[0]}`); copie(b, () => url); x.firstElementChild.append(b); };
document.querySelectorAll('[data-imprime]').forEach(b => { b.hidden = false; b.onclick = () => { document.body.classList.add('sans'); addEventListener('afterprint', () => document.body.classList.remove('sans'), { once: true }); print(); }; });
if ($('the')) {
  document.querySelectorAll('.ex').forEach(x => lier(x, location.href.split('#')[0] + '#' + x.id));
  const E = [...document.querySelectorAll('.ex')];
  let d = '0', an = '';
  $('thf').hidden = false; $('thf').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.an) an = an === b.dataset.an ? '' : b.dataset.an; else d = b.dataset.d;
    $('thf').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.an ? x.dataset.an === an : x.dataset.d === d)); E.forEach(x => x.hidden = (d !== '0' && x.dataset.d !== d) || (an !== '' && x.dataset.an !== an));
    let v = $('rien'); if (!v) { v = document.createElement('p'); v.id = 'rien'; v.className = 'g'; v.setAttribute('role', 'status'); $('the').prepend(v); } v.textContent = E.every(x => x.hidden) ? 'Aucun exercice pour ce choix.' : '';
    document.querySelectorAll('#the>section:not(.simu)').forEach(s => s.hidden = !s.querySelector('.ex:not([hidden])')); document.querySelectorAll('.som a').forEach(a => a.parentElement.hidden = $(a.hash.slice(1)).hidden); large($('the'));
    const h = $('the').getBoundingClientRect().top; if (h < 0) scrollTo({ top: scrollY + h - 120 });
  };
  const met = d => { const z = d.querySelector('.co'); if (d.open && !z.dataset.fait) { z.dataset.fait = 1; z.innerHTML = tex(z.innerHTML); large(z); } };
  $('the').addEventListener('toggle', e => met(e.target), true); large($('the')); document.fonts?.ready.then(() => large($('the')));
}

/* Recherche dans les titres des exercices */
const nu = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[’'\-–]/g, ' ');
if ($('q')) {
  let L; const charge = () => L ||= fetch('exercices.json').then(r => r.json()).then(T => T.flatMap(t => t.e.map(e => ({ u: `${t.id}/#exercice-${e[0]}`, d: Math.abs(e[1]), h: e[5] || e[2].replace(/&/g, '&amp;').replace(/</g, '&lt;'), th: t.t, a: nu(e[2]), b: nu(`${e[2]} ${e[3]} ${t.t}`), c: nu(`${e[2]} ${e[3]} ${t.t} ${e[4]}`) }))));
  const cherche = async () => {
    const v = $('q').value.trim(), M = nu(v).split(/\s+/).filter(Boolean); if (nu(v).length < 2) { $('qr').innerHTML = ''; $('qn').textContent = $('qn').dataset.n; return; }
    let E; try { E = await charge(); } catch { L = 0; $('qn').textContent = 'La liste des exercices n’a pas pu être chargée.'; return; } if (v !== $('q').value.trim()) return;
    const mot = (s, m) => (' ' + s).includes(' ' + m), rang = e => M.every(m => mot(e.a, m)) ? 3 : M.every(m => mot(e.b, m)) ? 2 : M.every(m => mot(e.c, m)) ? 1 : 0, R = E.filter(rang).sort((x, y) => rang(y) - rang(x));
    $('qn').textContent = R.length ? `${R.length} exercice${R.length > 1 ? 's' : ''}${R.length > 40 ? ', les 40 premiers sont affichés' : ''}` : 'Aucun exercice trouvé. Essayez un seul mot, ou le nom du thème.';
    $('qr').innerHTML = R.slice(0, 40).map(e => `<li><a href="${e.u}"><span>${e.h}</span> <span class="et" role="img" aria-label="Difficulté ${e.d} sur 3">${'★'.repeat(e.d)}</span><small>${e.th}</small></a></li>`).join('');
  };
  $('qn').dataset.n = $('qn').textContent; $('q').oninput = cherche; $('q').onfocus = () => charge().catch(() => L = 0); if ($('q').value) cherche();
}

/* Colle au hasard. L'adresse garde le tirage : #suites-12,series-4,matrices-7 */
if ($('colle')) {
  let L, T; const pages = {}, hasard = a => a[Math.floor(Math.random() * a.length)];
  const charge = () => L ||= fetch('../exercices.json').then(r => r.json()).then(t => { T = Object.fromEntries(t.map(x => [x.id, x])); return t.flatMap(x => x.e.map(e => ({ id: x.id, gr: x.gr, k: e[0], d: Math.abs(e[1]), a: Math.sign(e[1]) }))); });
  const lire = id => pages[id] ||= fetch(`../${id}/`).then(r => { if (!r.ok) throw 0; return r.text(); }).then(h => new DOMParser().parseFromString(h, 'text/html'));
  const possibles = (E, n) => { const t = $('cot').value; return E.filter(e => (!t || e.id === t || e.gr === t) && (!$('cop').value || e.a === +$('cop').value) && (!n || n.includes(e.d))); };
  // Un exercice encore absent de la colle, si possible d'un autre thème que les autres
  const tire = (E, n, C) => { const cle = e => e.id + e.k, libre = L => L.filter(e => !C.some(c => cle(c) === cle(e))), P = libre(possibles(E, n)), Q = P.length ? P : libre(possibles(E, '')), N = Q.filter(e => !C.some(c => c.id === e.id)); return hasard(N.length ? N : Q); };
  // Tous les niveaux : un exercice ★ d'abord, puis des ★★ ou ★★★ ; la colle est toujours rangée par difficulté croissante
  const niveau = i => $('con').value === '123' ? String(i + 1) : $('con').value || (i ? '23' : '1'), range = () => colle.sort((a, b) => a.d - b.d);
  let colle = [], tour = 0;
  async function montre() {
    const moi = ++tour, A = [];
    try { for (const e of colle) { const d = await lire(e.id), a = d.getElementById('exercice-' + e.k); if (!a) throw 0; A.push(document.importNode(a, true)); } } catch { $('cod').textContent = 'Les exercices n’ont pas pu être chargés. Vérifiez votre connexion, puis recommencez.'; return; }
    if (moi !== tour) return; const vus = new Set();
    A.forEach((a, i) => { const e = colle[i], h = a.querySelector('h3'), t = h.firstChild; a.id = 'colle-' + (i + 1); t.data = t.data.replace(/^\d+/, i + 1); a.querySelectorAll('a[href^="#"]').forEach(l => l.href = `../${e.id}/${l.getAttribute('href')}`);
      const s = document.createElement('span'); s.className = 'g pt'; s.innerHTML = `<a href="../${e.id}/#exercice-${e.k}">${T[e.id].t}, exercice ${e.k}</a>`; a.firstElementChild.append(s);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lien'; b.textContent = 'Changer cet exercice'; b.onclick = async () => { const E = await charge(); const n = tire(E, niveau(i), colle); if (n) { colle[i] = n; garde(); await montre(); $('colle-' + (colle.indexOf(n) + 1))?.querySelector('button').focus(); } }; a.firstElementChild.append(b); });
    $('cor').replaceChildren(...A); $('coa').hidden = false; large($('cor')); document.fonts?.ready.then(() => large($('cor')));
    $('cod').textContent = !colle.length ? 'Aucun exercice pour ce choix.' : colle.length < 3 ? `Il n’y a que ${colle.length} exercice${colle.length > 1 ? 's' : ''} pour ce choix.` : $('con').value === '123' && new Set(colle.map(e => e.d)).size < 3 ? 'Ce thème n’a pas d’exercice de chaque niveau : la colle est complétée avec un autre niveau.' : '';
  }
  const garde = () => range() && history.replaceState(null, '', '#' + colle.map(e => `${e.id}-${e.k}`).join(','));
  $('colle').onsubmit = async ev => { ev.preventDefault(); let E; try { E = await charge(); } catch { L = 0; $('cod').textContent = 'Les exercices n’ont pas pu être chargés. Vérifiez votre connexion, puis recommencez.'; return; } colle = []; for (let i = 0; i < 3; i++) { const e = tire(E, niveau(i), colle); if (e) colle.push(e); } garde(); montre(); };
  $('cor').addEventListener('toggle', e => { const z = e.target.querySelector?.('.co'); if (e.target.open && z && !z.dataset.fait) { z.dataset.fait = 1; z.innerHTML = tex(z.innerHTML).replace(/href="#/g, `href="../${colle[+e.target.closest('.ex').id.slice(6) - 1].id}/#`); large(z); } }, true);
  copie($('col'), () => location.href);
  const depuis = async () => { const H = location.hash.slice(1).split(',').map(x => x.match(/^([a-z-]+)-(\d+)$/)).filter(Boolean).slice(0, 5); if (!H.length) return; const E = await charge().catch(() => []); colle = H.map(([, id, k]) => E.find(e => e.id === id && e.k === +k)).filter(Boolean); range(); if (colle.length) montre(); };
  addEventListener('hashchange', depuis); depuis();
}

/* Sommaire : la partie en cours de lecture est marquée */
{ const A = [...document.querySelectorAll('.som a')], C = A.map(a => $(decodeURIComponent(a.hash.slice(1)))); let at = 0;
  const ou = () => { at = 0; let k = -1; C.forEach((c, i) => { if (c && c.offsetParent && c.getBoundingClientRect().top < innerHeight * .3) k = i; }); A.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
  if (A.length) { addEventListener('scroll', () => { if (!at) at = requestAnimationFrame(ou); }, { passive: true }); ou(); } }

/* Chapitres de lycée : mêmes formules larges, à l'ouverture de la page puis à celle d'un corrigé */
const chap = $('essentiel')?.parentElement;
if (chap) { large(chap); document.fonts?.ready.then(() => large(chap)); chap.addEventListener('toggle', e => { if (e.target.open) large(e.target); }, true); }

/* Entraînement au calcul */
if ($('sea')) {
  const ni = +(location.hash.match(/^#niveau-([0-3])$/)?.[1] ?? 1);
  Site.neuf({ th: $('sea').dataset.theme, ni, num: String(1000 + Math.floor(Math.random() * 9000)) });
  const maj = () => { Site.choix(maj); Site.seance($('sea'), k => { $('sco').textContent = `${k} juste${k > 1 ? 's' : ''} sur 10`; }); }; maj();
}
}
