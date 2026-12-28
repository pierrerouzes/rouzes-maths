// Figures animées des programmes (rubrique « Animations »). Chaque bloc ne démarre que si sa figure est dans la page.
{
const NUIT = '#13233a', BLEU = '#1f4470', GREN = '#8b1a2f', ENC = '#1a1f2b', FILC = '#1a1f2b22', al = Math.random, $ = i => document.getElementById(i);
const nb = v => v.toLocaleString('fr-FR'), dec = (v, k) => v.toFixed(k).replace('.', ',');
// Canevas net sur tous les écrans ; f(c, W, H) redessine tout
function toile(cv, f) {
  const go = () => { const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; const r = Math.min(2, devicePixelRatio || 1), w = Math.round(W * r), h = Math.round(H * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); f(c, W, H); };
  new ResizeObserver(go).observe(cv); return go;
}
// Boutons d'une figure ; pas() avance l'animation et renvoie false quand elle est finie
function figure(id, { pas, dessine, actions = {}, choix, fini }) {
  const z = $(id); if (!z) return; const cv = z.querySelector('canvas'), go = z.querySelector('[data-a="go"]'), dit = z.querySelector('.dit'); let rq = 0;
  const peint = toile(cv, (c, W, H) => { const t = dessine(c, W, H); if (t !== undefined) Formules.ecrit(dit, t); });
  const stop = () => { cancelAnimationFrame(rq); rq = 0; go.textContent = 'Lancer'; }, tour = () => { if (!cv.clientWidth) return stop(); const suite = pas(cv.clientWidth, cv.clientHeight); peint(); if (suite === false) stop(); else rq = requestAnimationFrame(tour); };
  const lance = () => { go.textContent = 'Pause'; rq = requestAnimationFrame(tour); };
  // Une figure terminée repart du début quand on la relance
  go.onclick = () => { if (rq) return stop(); if (actions.raz && fini?.(cv.clientWidth, cv.clientHeight)) actions.raz(cv.clientWidth, cv.clientHeight); lance(); };
  for (const [a, f] of Object.entries(actions)) z.querySelector(`[data-a="${a}"]`).onclick = e => { if (f(cv.clientWidth, cv.clientHeight, e.currentTarget) === 'stop') stop(); peint(); };
  const g = z.querySelector('[data-choix]'); if (g) g.onclick = e => { const b = e.target.closest('button'); if (!b) return; g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); stop(); choix(b.dataset.v, cv.clientWidth, cv.clientHeight); peint(); };
  z.querySelectorAll('input').forEach(r => { const o = r.closest('label').querySelector('output'), m = () => { Formules.note(o, r.dataset.txt || r.value.replace('.', ',')); }; r.addEventListener('input', () => { r.oninput2 && r.oninput2(); m(); peint(); }); r.maj = m; m(); });
  return { cv, peint, stop, lance };
}

/* Jeu de la vie : l'ensemble des cases vivantes, repérées depuis le centre */
if ($('p-vie')) {
  const MOTIFS = { canon: '0,4 0,5 1,4 1,5 10,4 10,5 10,6 11,3 11,7 12,2 12,8 13,2 13,8 14,5 15,3 15,7 16,4 16,5 16,6 17,5 20,2 20,3 20,4 21,2 21,3 21,4 22,1 22,5 24,0 24,1 24,5 24,6 34,2 34,3 35,2 35,3', planeur: '1,0 2,1 0,2 1,2 2,2', r: '1,0 2,0 0,1 1,1 1,2' };
  let V = new Set(), gen = 0, motif = 'canon', im = 0, pret = false; const cle = (x, y) => x + ',' + y, T = W => Math.max(8, W / 100), bords = (W, H) => { const t = T(W); return [Math.ceil(W / t / 2), Math.ceil(H / t / 2), t]; };
  const pose = (W, H) => { gen = 0; const [a, b] = bords(W, H); V = new Set(); if (motif === 'hasard') { for (let x = -a; x < a; x++) for (let y = -b; y < b; y++) if (al() < .25) V.add(cle(x, y)); } else if (motif !== 'vide') { const d = motif === 'canon' ? [Math.max(-a + 2, -30), -b + 3] : motif === 'planeur' ? [-a + 2, -b + 2] : [0, 0]; MOTIFS[motif].split(' ').forEach(q => { const [x, y] = q.split(',').map(Number); V.add(cle(x + d[0], y + d[1])); }); } };
  const suivante = (W, H) => { const [a, b] = bords(W, H), n = new Map(); V.forEach(q => { const [x, y] = q.split(',').map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) { const k = cle(x + i, y + j); n.set(k, (n.get(k) || 0) + 1); } }); const N = new Set(); n.forEach((v, k) => { if (v === 3 || (v === 2 && V.has(k))) { const [x, y] = k.split(',').map(Number); if (x >= -a && x < a && y >= -b && y < b) N.add(k); } }); V = N; gen++; };
  const F = figure('p-vie', {
    pas: (W, H) => { if (++im % 4 === 0) suivante(W, H); return V.size > 0; },
    actions: { pas: (W, H) => { suivante(W, H); return 'stop'; }, raz: (W, H) => { pose(W, H); return 'stop'; } }, choix: (v, W, H) => { motif = v; pose(W, H); },
    dessine: (c, W, H) => { if (!pret) { pret = true; pose(W, H); for (let i = 0; i < 100; i++) suivante(W, H); } const [, , t] = bords(W, H); c.strokeStyle = FILC; c.lineWidth = .6; c.beginPath(); for (let x = (W / 2) % t; x < W; x += t) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = (H / 2) % t; y < H; y += t) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); c.fillStyle = BLEU; V.forEach(q => { const [x, y] = q.split(',').map(Number); c.fillRect(W / 2 + x * t + .7, H / 2 + y * t + .7, t - 1.4, t - 1.4); }); return `Génération $${nb(gen)}$, $${nb(V.size)}$ case${V.size > 1 ? 's' : ''} vivante${V.size > 1 ? 's' : ''}.`; } });
  F.cv.style.cursor = 'cell'; F.cv.onclick = e => { const r = F.cv.getBoundingClientRect(), t = T(r.width), k = cle(Math.floor((e.clientX - r.left - r.width / 2) / t), Math.floor((e.clientY - r.top - r.height / 2) / t)); V.has(k) ? V.delete(k) : V.add(k); F.peint(); };
}

/* Fourmi de Langton */
if ($('p-fourmi')) {
  // Départ à 9 cases noires de B. Naskręcki (26 décembre 2026), qui ne mène pas à l'autoroute : (x, y), y vers le haut
  const NEUF = ['-2,1', '2,7', '3,4', '3,14', '4,4', '4,7', '4,11', '5,5', '5,8']; let N, x, y, dx, dy, n, neuf = false, m = 0; const raz = () => { N = new Set(neuf ? NEUF : []); m = 14; x = y = n = 0; dx = 0; dy = 1; }, un = () => { const k = x + ',' + y; if (N.has(k)) { [dx, dy] = [-dy, dx]; N.delete(k); } else { [dx, dy] = [dy, -dx]; N.add(k); } x += dx; y += dy; n++; m = Math.max(m, Math.abs(x), Math.abs(y)); };
  const fin = () => neuf ? 100000 : 11000, t = (W, H) => neuf ? Math.min(W, H) / (2 * m + 6) : Math.min(W / 76, H / 50), hors = (W, H) => { if (neuf) return n >= 1e6; const u = t(W, H); return Math.abs(x) * u > W / 2 + 2 * u || Math.abs(y) * u > H / 2 + 2 * u; }, r = $('p-fourmi-v'), VIT = [1, 5, 25, 100, 400]; let im = 0;
  const debut = () => { raz(); while (n < (neuf ? fin() : 8000)) un(); }; debut(); r.dataset.txt = '×25';
  const F = figure('p-fourmi', { fini: hors, pas: (W, H) => { const v = +r.value; if (v === 0 && ++im % 6) return; for (let i = 0; i < VIT[v]; i++) { if (hors(W, H)) return false; un(); } }, actions: { fin: () => { raz(); while (n < fin()) un(); return 'stop'; }, raz: () => { raz(); return 'stop'; } },
    choix: v => { neuf = v === '9'; $('p-fourmi').querySelector('[data-a="fin"]').textContent = `Aller à ${nb(fin())} pas`; debut(); },
    dessine: (c, W, H) => { const u = t(W, H), X = a => W / 2 + (a + (neuf ? 0 : 4)) * u, Y = b => H / 2 - b * u; c.fillStyle = NUIT; N.forEach(q => { const [a, b] = q.split(',').map(Number); c.fillRect(X(a) - u / 2, Y(b) - u / 2, u + .3, u + .3); }); c.fillStyle = GREN; c.beginPath(); c.arc(X(x), Y(y), Math.max(3, u * .6), 0, 7); c.fill(); return `$${nb(n)}$ pas, $${nb(N.size)}$ cases noires. La fourmi est le point grenat.`; } });
  r.oninput2 = () => { r.dataset.txt = '×' + VIT[+r.value]; };
}

/* Mandelbrot et Julia */
const mj = $('p-mandel');
if (mj) {
  const [cm, cj] = mj.querySelectorAll('canvas'), dit = mj.querySelector('.dit'), cadre = mj.querySelector('.grand');
  // Une bande de l'image : temps de fuite lissé, puis couleur. Fonction autonome, car elle est aussi envoyée aux fils de calcul.
  function bande({ x0, y0, p, w, h, N, julia }) {
    const pal = [[238, 241, 242], [157, 180, 204], [31, 68, 112], [139, 26, 47], [240, 201, 196]], S = [0, .3, .58, .8, 1], D = new Uint8ClampedArray(4 * w * h), L = Math.log(161);
    const TAB = Array.from({ length: 512 }, (_, i) => { const u = i / 511; let k = 0; while (k < 3 && u > S[k + 1]) k++; const v = (u - S[k]) / (S[k + 1] - S[k]); return pal[k].map((a, j) => Math.round(a + (pal[k + 1][j] - a) * v)); });
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
      const X = x0 + i * p, Y = y0 - j * p, a = julia ? julia[0] : X, b = julia ? julia[1] : Y; let x = julia ? X : 0, y = julia ? Y : 0, n = 0, x2 = x * x, y2 = y * y, xs = 9, ys = 9, rep = 8;
      if (!julia) { const q = (X - .25) ** 2 + Y * Y; if (q * (q + X - .25) <= Y * Y / 4 || (X + 1) ** 2 + Y * Y <= .0625) n = N; }
      while (n < N && x2 + y2 <= 64) { y = 2 * x * y + b; x = x2 - y2 + a; x2 = x * x; y2 = y * y; n++; if (x === xs && y === ys) n = N; else if (n === rep) { xs = x; ys = y; rep *= 2; } }
      let C = [19, 35, 58];
      if (n < N) { let t = Math.log(1 + Math.max(0, n + 1.6 - Math.log2(Math.log2(x2 + y2 + 2)))) / L; if (t > 1) { t = (1 + 3 * (t - 1)) % 2; if (t > 1) t = 2 - t; } C = TAB[Math.floor(t * 511)]; }
      D[o] = C[0]; D[o + 1] = C[1]; D[o + 2] = C[2]; D[o + 3] = 255;
    }
    return D;
  }
  const RAP = 1e-11, net = () => Math.min(1.5, devicePixelRatio || 1), toileDe = (w, h) => { const t = document.createElement('canvas'); t.width = w; t.height = h; return t; };
  const X0 = () => cm.width > 1.35 * cm.height ? -.45 : -.7; // vue entière décalée pour laisser la place à Julia dans le coin
  let c = [-.12256, .74486], v = { x: -.45, y: 0, z: 1 }, img = null, tours = 0;
  // Taille d'un pixel du canevas, pour une vue donnée
  const pas = u => u.z * Math.max(3.1 / cm.width, 2.5 / cm.height);
  const iter = u => Math.round(400 - 260 * Math.log10(u.z));

  /* Fils de calcul : l'image est découpée en bandes ; sans eux, le même calcul se fait ici, par petits morceaux */
  const file = []; let fils = [];
  const donne = f => { if (f.t || !file.length) return; f.t = file.shift(); f.envoie(f.t); }, pousse = () => fils.forEach(donne);
  const recu = (f, D) => { const t = f.t; f.t = null; t.fin(new ImageData(D, t.w, t.h)); donne(f); };
  const local = f => { f.envoie = t => setTimeout(() => { if (f.t === t) recu(f, bande(t.d)); }); };
  const demarre = () => {
    const n = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)); let url = null; try { url = URL.createObjectURL(new Blob([`${bande};onmessage=e=>{const D=bande(e.data);postMessage(D,[D.buffer])}`], { type: 'text/javascript' })); } catch { }
    for (let i = 0; i < n; i++) { const f = { t: null }; fils.push(f); try { const w = new Worker(url); f.envoie = t => w.postMessage(t.d); w.onmessage = e => recu(f, e.data); w.onerror = e => { e.preventDefault(); if (f.mort) return; f.mort = 1; w.terminate(); local(f); if (f.t) f.envoie(f.t); }; } catch { local(f); } }
  };

  /* `img` garde l'image sans le repère, avec la vue qu'elle représente ; elle est étirée en attendant le calcul */
  const place = (g, source, u, p) => { const q = pas(v); g.drawImage(source, cm.width / 2 + (u.x - v.x) / q - source.width * p / q / 2, cm.height / 2 - (u.y - v.y) / q - source.height * p / q / 2, source.width * p / q, source.height * p / q); };
  const montre = () => {
    if (!img) return; const g = cm.getContext('2d'), p = pas(v), r = cm.width / cm.clientWidth, X = cm.width / 2 + (c[0] - v.x) / p, Y = cm.height / 2 - (c[1] - v.y) / p; g.drawImage(img, 0, 0); g.lineWidth = 2 * r;
    for (const [k, s] of [['#fff', 8], [GREN, 6]]) { g.strokeStyle = k; g.beginPath(); g.arc(X, Y, s * r, 0, 7); g.stroke(); }
  };
  let prevue = 0; const bientot = () => { if (!prevue) prevue = requestAnimationFrame(() => { prevue = 0; montre(); }); };
  let ebauche = false, encore = false;
  const calcule = () => {
    if (ebauche) { encore = true; return; } // une ébauche est en cours : la suivante partira de la dernière vue
    const t0 = ++tours, u = { ...v }, p = pas(u), W = cm.width, H = cm.height, N = iter(u), w = Math.ceil(W / 4), h = Math.ceil(H / 4), petit = toileDe(w, h); file.length = 0; ebauche = true; encore = false;
    const decoupe = (w, h, p, ht, fin) => { let reste = Math.ceil(h / ht); for (let y = 0; y < h; y += ht) { const k = Math.min(ht, h - y); file.push({ w, h: k, d: { x0: u.x - (w / 2 - .5) * p, y0: u.y + (h / 2 - y - .5) * p, p, w, h: k, N }, fin: I => fin(I, y, !--reste) }); } pousse(); };
    decoupe(w, h, 4 * p, 12, (I, y, dernier) => {
      petit.getContext('2d').putImageData(I, 0, y); if (!dernier) return;
      ebauche = false; if (W !== cm.width || H !== cm.height) return calcule();
      place(img.getContext('2d'), petit, u, 4 * p); bientot(); if (encore) return calcule();
      decoupe(W, H, p, 16, (J, y) => { if (t0 !== tours) return; img.getContext('2d').putImageData(J, 0, y); bientot(); });
    });
  };
  const julia = () => {
    const W = cj.clientWidth, H = cj.clientHeight; if (!W) return; const r = net(), w = cj.width = Math.round(W * r), h = cj.height = Math.round(H * r), p = 3.6 / w; cj.getContext('2d').putImageData(new ImageData(bande({ x0: -(w / 2 - .5) * p, y0: (h / 2 - .5) * p, p, w, h, N: 300, julia: c }), w, h), 0, 0);
  };
  const plus = mj.querySelector('[data-a="plus"]'), moins = mj.querySelector('[data-a="moins"]'), tout = mj.querySelector('[data-a="tout"]'), plein = mj.querySelector('[data-a="plein"]'), bts = [...mj.querySelectorAll('[data-v]')];
  const texte = () => {
    let x = 0, y = 0, n = 0; while (n < 2000 && x * x + y * y <= 4) { [x, y] = [x * x - y * y + c[0], 2 * x * y + c[1]]; n++; }
    const k = Math.min(14, Math.max(4, 3 + Math.ceil(-Math.log10(v.z)))); Formules.ecrit(dit, `$c=${dec(c[0], k)}${c[1] < 0 ? '-' : '+'}${dec(Math.abs(c[1]), k)}\\,\\mathrm i$. ` + (n < 2000 ? `La suite partie de $0$ s’échappe après $${n}$ étape${n > 1 ? 's' : ''} : l’ensemble de Julia est en poussière.` : 'Après $2\\,000$ étapes, la suite partie de $0$ n’a pas dépassé $2$ : l’ensemble de Julia semble d’un seul tenant, mais ce test ne le prouve pas.') + (v.z < 1 ? ` Zoom : $\\times ${v.z > .1 ? dec(1 / v.z, 1) : nb(Number((1 / v.z).toPrecision(2)))}$.` : ''));
    plus.disabled = v.z <= RAP; moins.disabled = tout.disabled = v.z >= 1;
  };
  const vers = (x, y, z) => {
    const a = v, q = pas(a), avant = toileDe(cm.width, cm.height); z = Math.max(RAP, Math.min(1, z)); v = z === 1 ? { x: X0(), y: 0, z } : { x: Math.max(-2.3, Math.min(1, x)), y: Math.max(-1.4, Math.min(1.4, y)), z };
    avant.getContext('2d').drawImage(img, 0, 0); const g = img.getContext('2d'); g.fillStyle = '#eef1f2'; g.fillRect(0, 0, cm.width, cm.height); place(g, avant, a, q); bientot(); texte(); calcule();
  };
  // Zoom autour du point (X, Y) du canevas, qui reste en place
  const autour = (X, Y, k) => { const p = pas(v), z = Math.max(RAP, Math.min(1, v.z * k)), dx = (X - cm.width / 2) * p, dy = (Y - cm.height / 2) * p, f = z / v.z; vers(v.x + dx * (1 - f), v.y - dy * (1 - f), z); };
  const ici = e => { const r = cm.getBoundingClientRect(), k = cm.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const choisit = (x, y) => { c = [x, y]; bts.forEach(b => b.setAttribute('aria-pressed', false)); bientot(); julia(); texte(); };

  // Molette : seulement si la souris a bougé sur l'image, pour ne pas bloquer le défilement de la page ; en vue entière, reculer fait défiler la page
  let armee = false; addEventListener('scroll', () => { armee = false; }, { passive: true });
  cm.addEventListener('wheel', e => { if (!armee && !document.fullscreenElement || e.deltaY > 0 && v.z >= 1 || !e.deltaY) return; e.preventDefault(); const d = e.deltaY * [1, 33, 400][e.deltaMode]; autour(...ici(e), Math.exp(Math.max(-240, Math.min(240, d)) * (e.ctrlKey ? .01 : .0022))); }, { passive: false });
  // Souris : glisser déplace, un simple clic choisit c. Doigt : un appui choisit c, deux doigts zooment et déplacent
  let gl = null;
  cm.onpointerdown = e => { if (e.pointerType === 'touch' || e.button) return; gl = { X: e.clientX, Y: e.clientY, v, bouge: false }; cm.setPointerCapture(e.pointerId); };
  cm.onpointermove = e => { if (e.movementX || e.movementY) armee = true; if (!gl) return; const dx = e.clientX - gl.X, dy = e.clientY - gl.Y; if (!gl.bouge && Math.hypot(dx, dy) < 5) return; gl.bouge = true; if (v.z >= 1) return; cm.style.cursor = 'grabbing'; const p = pas(v) * cm.width / cm.clientWidth; vers(gl.v.x - dx * p, gl.v.y + dy * p, v.z); };
  cm.onpointerup = cm.onpointercancel = () => { if (gl) glisse = gl.bouge; gl = null; cm.style.cursor = ''; }; let glisse = false, pince = null;
  cm.onclick = e => { if (glisse) { glisse = false; return; } const [X, Y] = ici(e), p = pas(v); choisit(v.x + (X - cm.width / 2) * p, v.y - (Y - cm.height / 2) * p); };
  const deux = t => { const [a, b] = [ici(t[0]), ici(t[1])]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
  cm.addEventListener('touchstart', e => { if (e.touches.length === 2) { pince = deux(e.touches); e.preventDefault(); } }, { passive: false });
  cm.addEventListener('touchmove', e => { if (e.touches.length !== 2 || !pince) return; e.preventDefault(); const n = deux(e.touches), p = pas(v), k = pince[2] / Math.max(1, n[2]), z = Math.max(RAP, Math.min(1, v.z * k)), q = p * z / v.z; vers(v.x + (pince[0] - cm.width / 2) * p - (n[0] - cm.width / 2) * q, v.y - (pince[1] - cm.height / 2) * p + (n[1] - cm.height / 2) * q, z); pince = n; }, { passive: false });
  cm.addEventListener('touchend', () => { pince = null; });
  cm.onkeydown = e => { const k = { '+': .6, '=': .6, '-': 1 / .6 }[e.key], d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) autour(cm.width / 2, cm.height / 2, k); else if (d && v.z < 1) vers(v.x + d[0] * 60 * pas(v), v.y + d[1] * 60 * pas(v), v.z); else return; e.preventDefault(); };

  bts.forEach(b => b.onclick = () => { bts.forEach(x => x.setAttribute('aria-pressed', x === b)); c = b.dataset.v.split(',').map(Number); julia(); vers(0, 0, 1); });
  plus.onclick = () => vers(c[0], c[1], v.z / 3); moins.onclick = () => vers(v.x, v.y, v.z * 3); tout.onclick = () => vers(0, 0, 1);
  if (cadre.requestFullscreen && document.fullscreenEnabled) { plein.onclick = () => document.fullscreenElement ? document.exitFullscreen() : cadre.requestFullscreen().catch(() => { plein.hidden = true; }); document.addEventListener('fullscreenchange', () => { plein.textContent = document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran'; }); } else plein.hidden = true;
  let taille = ''; new ResizeObserver(() => {
    const W = cm.clientWidth, H = cm.clientHeight, t = W + '/' + H; if (!W || t === taille) return; taille = t; if (!fils.length) demarre();
    cm.width = Math.round(W * net()); cm.height = Math.round(H * net()); if (v.z === 1) v = { x: X0(), y: 0, z: 1 }; img = toileDe(cm.width, cm.height); const g = img.getContext('2d'); g.fillStyle = '#eef1f2'; g.fillRect(0, 0, cm.width, cm.height); texte(); calcule(); julia();
  }).observe(cm);
}

/* Jeu du chaos : points dans le carré [0, 1]², y vers le haut */
if ($('p-chaos')) {
  const poly = (n, d = 0) => Array.from({ length: n }, (_, k) => [.5 + .5 * Math.cos(Math.PI / 2 + d + 2 * Math.PI * k / n), .5 + .5 * Math.sin(Math.PI / 2 + d + 2 * Math.PI * k / n)]), COUL = [BLEU, GREN, '#6b7f96', '#13233a', '#b0596a'], MAX = 60000;
  const FOU = [[.01, 0, 0, 0, .16, 0], [.86, .85, .04, -.04, .85, 1.6], [.93, .2, -.26, .23, .22, 1.6], [1, -.15, .28, .26, .24, .44]];
  const R = { tri: [[[0, 0], [1, 0], [.5, .866]], .5], carre: [[[0, 0], [1, 0], [1, 1], [0, 1]], .5], penta: [poly(5), 1 / (1 + (1 + Math.sqrt(5)) / 2)] };
  let g = 'tri', x, y, der, L; const raz = () => { L = []; x = al(); y = al(); der = -1; if (g === 'fern') x = y = 0; };
  const un = () => { if (g === 'fern') { const h = al(), [, a, b, c, d, f] = FOU.find(t => h < t[0]); [x, y] = [a * x + b * y, c * x + d * y + f]; L.push([.5 + x / 10, y / 10, 0]); return; } const [S, r] = R[g]; let k; do k = Math.floor(al() * S.length); while (g === 'carre' && k === der); der = k; x = S[k][0] + (x - S[k][0]) * r; y = S[k][1] + (y - S[k][1]) * r; L.push([x, y, k]); };
  raz(); for (let i = 0; i < 6000; i++) un(); let im = 0;
  figure('p-chaos', { pas: () => { if (L.length < 30 && ++im % 8) return; const k = Math.min(300, 1 + Math.floor(L.length / 40)); for (let i = 0; i < k; i++) un(); return L.length < MAX; }, choix: v => { g = v; raz(); for (let i = 0; i < 6000; i++) un(); }, actions: { raz: () => { raz(); return 'stop'; } },
    dessine: (c, W, H) => { const k = Math.min(W, H) - 24, X = a => W / 2 + (a - .5) * k, Y = b => H - 12 - b * k * (g === 'tri' ? 1.1 : 1), kx = g === 'tri' ? 1.1 : 1, e = L.length < 300 ? 3 : L.length < 9000 ? 1.5 : 1; COUL.forEach((q, j) => { c.fillStyle = q; for (const p of L) if (p[2] === j) c.fillRect(W / 2 + (p[0] - .5) * k * kx - e / 2, Y(p[1]) - e / 2, e, e); }); if (g !== 'fern') { c.fillStyle = ENC; R[g][0].forEach(s => { c.beginPath(); c.arc(W / 2 + (s[0] - .5) * k * kx, Y(s[1]), 3.5, 0, 7); c.fill(); }); } return `${nb(L.length)} point${L.length > 1 ? 's' : ''}.` + (g === 'fern' ? '' : ' La couleur indique le dernier sommet tiré.'); } });
}

/* Planche de Galton */
if ($('p-galton')) {
  const rn = $('p-galton-n'), rp = $('p-galton-p'); let n, p, cases, N, B, im; const vide = () => { n = +rn.value; p = +rp.value; cases = Array(n + 1).fill(0); N = 0; B = []; im = 0; }, mille = k => { for (let i = 0; i < k; i++) { let s = 0; for (let j = 0; j < n; j++) s += al() < p; cases[s]++; N++; } };
  vide(); mille(400);
  figure('p-galton', { pas: () => { if (im++ % 7 === 0) B.push({ r: 0, d: 0, t: 0, s: al() < p }); for (const b of B) { b.t += .14; if (b.t >= 1) { b.t -= 1; b.d += b.s; b.r++; b.s = al() < p; if (b.r > n) { cases[b.d]++; N++; b.fin = 1; } else if (b.r === n) { b.s = false; } } } B = B.filter(b => !b.fin); }, actions: { mille: () => mille(1000), raz: () => { vide(); return 'stop'; } },
    dessine: (c, W, H) => { const u = Math.min((W - 20) / (n + 1), 58), hc = H * .54, v = hc / (n + 1.6), X = (r, d) => W / 2 + (d - r / 2) * u, Y = r => 16 + r * v, bas = H - 26, hm = bas - hc - 14; let bi = [1]; for (let j = 0; j < n; j++) bi = Array.from({ length: j + 2 }, (_, k) => (bi[k - 1] || 0) * p + (bi[k] || 0) * (1 - p)); const m = Math.max(1, ...cases, ...bi.map(b => b * N));
      c.fillStyle = '#6b7f96'; for (let r = 0; r < n; r++) for (let d = 0; d <= r; d++) { c.beginPath(); c.arc(X(r, d), Y(r) + 8, 2.3, 0, 7); c.fill(); }
      c.fillStyle = '#9db4cc'; cases.forEach((q, k) => c.fillRect(X(n, k) - u / 2 + 1.5, bas - q / m * hm, u - 3, q / m * hm)); c.strokeStyle = ENC; c.lineWidth = 1; c.beginPath(); c.moveTo(X(n, 0) - u / 2, bas); c.lineTo(X(n, n) + u / 2, bas); c.stroke();
      if (N) { c.fillStyle = GREN; bi.forEach((b, k) => { c.beginPath(); c.arc(X(n, k), bas - b * N / m * hm, 3.4, 0, 7); c.fill(); }); }
      c.fillStyle = ENC; c.font = "15px KaTeX_Main,'STIX Two Text',serif"; c.textAlign = 'center'; if (u > 17) cases.forEach((_, k) => c.fillText(k, X(n, k), bas + 18));
      c.fillStyle = BLEU; for (const b of B) { const a = X(b.r, b.d), z = b.r < n ? X(b.r + 1, b.d + (b.s ? 1 : 0)) : a, y0 = Y(b.r), e = b.t; c.beginPath(); c.arc(a + (z - a) * e, y0 + v * e * e - 7 * Math.sin(Math.PI * e) * (1 - e), 4.2, 0, 7); c.fill(); }
      const moy = N ? cases.reduce((s, q, k) => s + q * k, 0) / N : 0; return `$${nb(N)}$ billes.` + (N ? ` Case moyenne : $${dec(moy, 2)}$, pour une espérance de $${dec(n * p, 2)}$.` : ''); } });
  rn.oninput2 = rp.oninput2 = () => { vide(); mille(400); };
}

/* Aiguille de Buffon : unités de l'écart a entre les rainures */
if ($('p-buffon')) {
  const LAMES = 5, r = $('p-buffon-l'); let l, N, C, A; const vide = () => { l = +r.value; N = C = 0; A = []; }, jette = k => { for (let i = 0; i < k; i++) { const y = al() * LAMES, t = al() * Math.PI, h = l / 2 * Math.sin(t), q = Math.abs(y - Math.round(y)) <= h; N++; C += q; A.push([al(), y, t, q]); } if (A.length > 700) A.splice(0, A.length - 700); };
  vide(); jette(150);
  figure('p-buffon', { pas: () => { jette(N < 60 ? (al() < .15 ? 1 : 0) : Math.min(40, Math.ceil(N / 200))); return N < 1e6; }, actions: { mille: () => jette(1000), raz: () => { vide(); return 'stop'; } },
    dessine: (c, W, H) => { const a = H / LAMES; c.strokeStyle = '#6b7f96'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= LAMES; i++) { const y = Math.min(H - .5, Math.max(.5, i * a)); c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); c.lineCap = 'round'; const f = Math.min(1, 220 / A.length + .3); for (const q of [false, true]) { c.strokeStyle = q ? GREN : BLEU; c.lineWidth = 1.6; c.globalAlpha = f; c.beginPath(); for (const [u, y, t, s] of A) if (s === q) { const X = u * W, dx = l * a / 2 * Math.cos(t), dy = l * a / 2 * Math.sin(t); c.moveTo(X - dx, y * a - dy); c.lineTo(X + dx, y * a + dy); } c.stroke(); } c.globalAlpha = 1;
      return `$${nb(N)}$ aiguilles, $${nb(C)}$ touchent une rainure (en grenat).` + (C ? ` Estimation de $\\pi$ : $${dec(2 * l * N / C, 4)}$.` : '') + (N > 700 ? ' On ne voit que les $700$ dernières.' : ''); } });
  r.oninput2 = () => { vide(); jette(150); };
}

/* Diagramme de Feigenbaum : à gauche les termes de la suite, à droite le diagramme (points calculés une fois, gardés en image) */
if ($('p-feig')) {
  const ra = $('p-feig-a'), ru = $('p-feig-u'), f = (a, x) => a * x * (1 - x), CADRE = [3.42, 3.68, .26, .74];
  // a min, a max, u min, u max, pas du curseur, valeur de a au départ, graduations de a et de u
  const VUES = { droite: [2.9, 4, 0, 1, .01, 3.2, [3, 3.5, 4], [0, .5, 1]], tout: [0, 4, 0, 1, .01, 2.6, [0, 1, 2, 3, 4], [0, .5, 1]], zoom: [...CADRE, .001, 3.5, [3.45, 3.5, 3.55, 3.6, 3.65], [.3, .5, .7]] };
  let vue = 'droite', img = null, cle = '', zone = null, avant = 0, dit = '', cleDit = '';
  const fr = v => String(+v.toFixed(3)).replace('.', ','), regle = a => { ra.value = a; ra.maj(); };
  const image = (w, h) => {
    const k = [vue, w, h].join(); if (k === cle) return img; cle = k; img = document.createElement('canvas'); img.width = w; img.height = h;
    const [a0, a1, u0, u1] = VUES[vue], g = img.getContext('2d'), I = g.createImageData(w, h), D = I.data, C = new Uint16Array(h + 1);
    for (let i = 0; i < w; i++) { const a = a0 + (a1 - a0) * (i + .5) / w; let x = .3; C.fill(0); for (let n = 0; n < 1500; n++) x = f(a, x); for (let n = 0; n < 800; n++) { x = f(a, x); const y = Math.floor((u1 - x) / (u1 - u0) * h); if (y >= 0 && y < h) { C[y]++; C[y + 1]++; } } for (let y = 0; y < h; y++) if (C[y]) { const o = 4 * (y * w + i); D[o] = 31; D[o + 1] = 68; D[o + 2] = 112; D[o + 3] = 255 * (1 - Math.exp(-.35 * C[y])); } }
    g.putImageData(I, 0, 0); return img;
  };
  // Valeurs dont la suite se rapproche : cycle de longueur au plus 64, cherché après 60 000 termes
  const cycle = (a, u) => { let x = u; for (let n = 0; n < 60000; n++) x = f(a, x); const L = [x]; for (let n = 0; n < 192; n++) L.push(x = f(a, x)); for (let p = 1; p <= 64; p++) { let ok = true; for (let n = 0; ok && n < 128; n++) ok = Math.abs(L[n] - L[n + p]) < 2e-5; if (ok) return L.slice(0, p); } return null; };
  const phrase = (a, u) => {
    const k = a + '/' + u; if (k === cleDit) return dit; cleDit = k; const d = `Pour $a=${fr(a)}$ et $u_0=${fr(u)}$, `, l = 1 - 1 / a;
    if (a <= 1) return dit = d + 'la suite converge vers $0$.';
    if (a <= 3) return dit = d + `la suite converge vers $1-\\tfrac1a${Math.abs(l * 1000 - Math.round(l * 1000)) < 1e-6 ? `=${fr(l)}` : `\\approx ${dec(l, 3)}`}$.`;
    const c = cycle(a, u); if (!c) return dit = d + 'on n’observe aucune régularité.';
    if (c.length === 1) return dit = d + `la suite est constante à partir d’un certain rang, égale à $${fr(c[0])}$.`;
    const v = c.slice().sort((x, y) => x - y).map(x => `$${dec(x, 3)}$`); return dit = d + `les termes se rapprochent de $${c.length}$ valeurs` + (c.length <= 4 ? ` : environ ${v.slice(0, -1).join(' ; ')} et ${v.at(-1)}.` : '.');
  };
  const T = "15px KaTeX_Main,'STIX Two Text',serif", TI = "italic 17px KaTeX_Math,'STIX Two Text',serif";
  const F = figure('p-feig', {
    fini: () => +ra.value >= +ra.max, pas: () => { const t = performance.now(); if (t - avant < 80) return; avant = t; regle(+ra.value + +ra.step); return +ra.value < +ra.max; },
    actions: { raz: () => { regle(ra.min); return 'stop'; } },
    choix: v => { vue = v; const [a0, a1, , , s, d] = VUES[v], a = +ra.value; ra.min = a0; ra.max = a1; ra.step = s; regle(a >= a0 && a <= a1 && v !== 'zoom' ? a : d); },
    dessine: (c, W, H) => {
      const a = +ra.value, u = +ru.value, large = W > 700, m = 40, [a0, a1, u0, u1, , , ga, gu] = VUES[vue];
      const G = large ? [m, 24, W * .4 - m, H - 24 - 36] : [m, 22, W - m - 14, H * .36 - 22], B = large ? [W * .4 + m + 14, 24, W * .6 - m - 14 - 20, H - 24 - 36] : [m, H * .36 + 58, W - m - 14, H * .64 - 58 - 34];
      const axes = ([x, y, w, h], gx, gy, X, Y, nx, ny) => { c.strokeStyle = ENC; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); gx.forEach(v => { c.moveTo(X(v), y + h); c.lineTo(X(v), y + h + 5); }); gy.forEach(v => { c.moveTo(x - 5, Y(v)); c.lineTo(x, Y(v)); }); c.stroke(); c.fillStyle = ENC; c.font = T; c.textAlign = 'center'; gx.forEach(v => c.fillText(fr(v), X(v), y + h + 20)); c.textAlign = 'right'; gy.forEach(v => c.fillText(fr(v), x - 8, Y(v) + 5)); c.textAlign = 'left'; c.font = TI; c.fillText(ny, x + 7, y - 6); if (ny === 'u') { const q = c.measureText('u').width; c.font = "italic 12px KaTeX_Math,'STIX Two Text',serif"; c.fillText('n', x + 8 + q, y - 2); c.font = TI; } c.fillText(nx, x + w + 5, y + h + 5); };
      // Suite
      const M = 50, X = n => G[0] + 6 + n / M * (G[2] - 12), Y = v => G[1] + (1 - v) * G[3], S = [u]; while (S.length <= M) S.push(f(a, S.at(-1)));
      c.strokeStyle = '#9db4cc'; c.lineWidth = 1; c.beginPath(); S.forEach((v, n) => c[n ? 'lineTo' : 'moveTo'](X(n), Y(v))); c.stroke(); c.fillStyle = BLEU; S.forEach((v, n) => { c.beginPath(); c.arc(X(n), Y(v), large ? 3 : 2.4, 0, 7); c.fill(); });
      axes(G, [0, 10, 20, 30, 40, 50], [0, .5, 1], X, Y, 'n', 'u');
      // Diagramme
      const r = Math.min(2, devicePixelRatio || 1), U = v => B[0] + (v - a0) / (a1 - a0) * B[2], V = v => B[1] + (u1 - v) / (u1 - u0) * B[3]; zone = B;
      c.drawImage(image(Math.round(B[2] * r), Math.round(B[3] * r)), ...B); if (vue !== 'zoom') { c.strokeStyle = GREN; c.lineWidth = 1.2; c.strokeRect(U(CADRE[0]), V(CADRE[3]), U(CADRE[1]) - U(CADRE[0]), V(CADRE[2]) - V(CADRE[3])); }
      axes(B, ga, gu, U, V, 'a', 'u'); c.strokeStyle = GREN; c.lineWidth = 1.6; c.beginPath(); c.moveTo(U(a), B[1]); c.lineTo(U(a), B[1] + B[3]); c.stroke();
      return phrase(a, u);
    } });
  // Cliquer ou glisser sur le diagramme choisit a
  const vers = e => { const q = F.cv.getBoundingClientRect(), [x, , w] = zone, [a0, a1] = VUES[vue]; regle(a0 + Math.max(0, Math.min(1, (e.clientX - q.left - x) / w)) * (a1 - a0)); F.peint(); }, dans = e => { const q = F.cv.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top; return zone && x > zone[0] - 8 && x < zone[0] + zone[2] + 8 && y > zone[1] - 8 && y < zone[1] + zone[3] + 8; };
  let tire = false; F.cv.style.touchAction = 'pan-y'; F.cv.onpointerdown = e => { if (!dans(e)) return; F.stop(); tire = true; F.cv.setPointerCapture(e.pointerId); vers(e); }; F.cv.onpointermove = e => { F.cv.style.cursor = tire || dans(e) ? 'ew-resize' : ''; if (tire) vers(e); }; F.cv.onpointerup = F.cv.onpointercancel = () => { tire = false; };
}

}
