// Figures animées des programmes (rubrique « Animations »). Chaque bloc ne démarre que si sa figure est dans la page.
{
const NUIT = '#13233a', BLEU = '#1f4470', GREN = '#8b1a2f', ENC = '#1a1f2b', FILC = '#1a1f2b22', al = Math.random, $ = i => document.getElementById(i);
const nb = v => v.toLocaleString('fr-FR'), dec = (v, k) => v.toFixed(k).replace('.', ',');
// Canevas net sur tous les écrans ; f(c, W, H) redessine tout
function toile(cv, f) {
  const go = () => { const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; const r = Math.min(2, devicePixelRatio || 1), w = Math.round(W * r), h = Math.round(H * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); f(c, W, H); };
  new ResizeObserver(go).observe(cv); return go;
}
// Boutons d'une figure ; pas(W, H, dt) avance l'animation de dt secondes et renvoie false quand elle est finie
function figure(id, { pas, dessine, actions = {}, choix, fini }) {
  const z = $(id); if (!z) return; const cv = z.querySelector('canvas'), go = z.querySelector('[data-a="go"]'), dit = z.querySelector('.dit'); const nomGo = go.textContent; let rq = 0, avant = 0;
  const peint = toile(cv, (c, W, H) => { const t = dessine(c, W, H); if (t !== undefined) Formules.ecrit(dit, t); });
  const stop = () => { cancelAnimationFrame(rq); rq = 0; go.textContent = nomGo; }, tour = t => { if (!cv.clientWidth) return stop(); const dt = avant ? Math.min(.1, (t - avant) / 1000) : 1 / 60; avant = t; const suite = pas(cv.clientWidth, cv.clientHeight, dt); peint(); if (suite === false) stop(); else rq = requestAnimationFrame(tour); };
  const lance = () => { go.textContent = 'Pause'; avant = 0; rq = requestAnimationFrame(tour); };
  // Une figure terminée repart du début quand on la relance
  go.onclick = () => { if (rq) return stop(); if (actions.raz && fini?.(cv.clientWidth, cv.clientHeight)) actions.raz(cv.clientWidth, cv.clientHeight); lance(); };
  for (const [a, f] of Object.entries(actions)) z.querySelector(`[data-a="${a}"]`).onclick = e => { if (f(cv.clientWidth, cv.clientHeight, e.currentTarget) === 'stop') stop(); peint(); };
  const g = z.querySelector('[data-choix]'); if (g) g.onclick = e => { const b = e.target.closest('button'); if (!b) return; g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); stop(); choix(b.dataset.v, cv.clientWidth, cv.clientHeight); peint(); };
  z.querySelectorAll('input').forEach(r => { const o = r.closest('label').querySelector('output'), m = () => { Formules.note(o, r.dataset.txt || r.value.replace('.', ',')); }; r.addEventListener('input', () => { r.oninput2 && r.oninput2(); m(); peint(); }); r.maj = m; m(); });
  return { cv, peint, stop, lance };
}

/* Jeu de la vie : l'ensemble des cases vivantes, repérées depuis le centre */
if ($('p-vie')) {
  const MOTIFS = { bloc: '-8,-1 -7,-1 -8,0 -7,0 6,0 7,0 8,0', canon: '0,4 0,5 1,4 1,5 10,4 10,5 10,6 11,3 11,7 12,2 12,8 13,2 13,8 14,5 15,3 15,7 16,4 16,5 16,6 17,5 20,2 20,3 20,4 21,2 21,3 21,4 22,1 22,5 24,0 24,1 24,5 24,6 34,2 34,3 35,2 35,3', planeur: '1,0 2,1 0,2 1,2 2,2', r: '1,0 2,0 0,1 1,1 1,2' };
  let V = new Set(), gen = 0, motif = 'canon', reste = 0, pret = false; const rv = $('p-vie-v'), VV = [1, 2, 5, 10, 20]; const cle = (x, y) => x + ',' + y, T = W => Math.max(8, W / 100), bords = (W, H) => { const t = T(W); return [Math.ceil(W / t / 2), Math.ceil(H / t / 2), t]; };
  const pose = (W, H) => { gen = 0; const [a, b] = bords(W, H); V = new Set(); if (motif === 'hasard') { for (let x = -a; x < a; x++) for (let y = -b; y < b; y++) if (al() < .25) V.add(cle(x, y)); } else if (motif !== 'vide') { const d = motif === 'canon' ? [Math.max(-a + 2, -30), -b + 3] : motif === 'planeur' ? [-a + 2, -b + 2] : [0, 0]; MOTIFS[motif].split(' ').forEach(q => { const [x, y] = q.split(',').map(Number); V.add(cle(x + d[0], y + d[1])); }); } };
  const suivante = (W, H) => { const [a, b] = bords(W, H), n = new Map(); V.forEach(q => { const [x, y] = q.split(',').map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) { const k = cle(x + i, y + j); n.set(k, (n.get(k) || 0) + 1); } }); const N = new Set(); n.forEach((v, k) => { if (v === 3 || (v === 2 && V.has(k))) { const [x, y] = k.split(',').map(Number); if (x >= -a && x < a && y >= -b && y < b) N.add(k); } }); V = N; gen++; };
  rv.dataset.txt = '5 générations par seconde'; rv.oninput2 = () => { const k = VV[+rv.value]; rv.dataset.txt = `${k} génération${k > 1 ? 's' : ''} par seconde`; };
  const F = figure('p-vie', {
    pas: (W, H, dt) => { for (reste += dt * VV[+rv.value]; reste >= 1; reste--) suivante(W, H); return V.size > 0; },
    actions: { pas: (W, H) => { suivante(W, H); return 'stop'; }, raz: (W, H) => { pose(W, H); return 'stop'; } }, choix: (v, W, H) => { motif = v; pose(W, H); },
    dessine: (c, W, H) => { if (!pret) { pret = true; pose(W, H); for (let i = 0; i < 100; i++) suivante(W, H); } const [, , t] = bords(W, H); c.strokeStyle = FILC; c.lineWidth = .6; c.beginPath(); for (let x = (W / 2) % t; x < W; x += t) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = (H / 2) % t; y < H; y += t) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); c.fillStyle = BLEU; V.forEach(q => { const [x, y] = q.split(',').map(Number); c.fillRect(W / 2 + x * t + .7, H / 2 + y * t + .7, t - 1.4, t - 1.4); }); return `Génération $${nb(gen)}$, $${nb(V.size)}$ case${V.size > 1 ? 's' : ''} vivante${V.size > 1 ? 's' : ''}.`; } });
  F.cv.style.cursor = 'cell'; F.cv.onclick = e => { const r = F.cv.getBoundingClientRect(), t = T(r.width), k = cle(Math.floor((e.clientX - r.left - r.width / 2) / t), Math.floor((e.clientY - r.top - r.height / 2) / t)); V.has(k) ? V.delete(k) : V.add(k); F.peint(); };
}

/* Fourmi de Langton */
if ($('p-fourmi')) {
  // Départ à 9 cases noires de B. Naskręcki (26 décembre 2026), qui ne mène pas à l'autoroute : (x, y), y vers le haut
  const NEUF = ['-2,1', '2,7', '3,4', '3,14', '4,4', '4,7', '4,11', '5,5', '5,8']; let N, x, y, dx, dy, n, neuf = false, m = 0; const raz = () => { N = new Set(neuf ? NEUF : []); m = neuf ? 14 : 6; x = y = n = 0; dx = 0; dy = 1; }, un = () => { const k = x + ',' + y; if (N.has(k)) { [dx, dy] = [-dy, dx]; N.delete(k); } else { [dx, dy] = [dy, -dx]; N.add(k); } x += dx; y += dy; n++; m = Math.max(m, Math.abs(x), Math.abs(y)); };
  const fin = () => neuf ? 100000 : 11000, t = (W, H) => neuf ? Math.min(W, H) / (2 * m + 6) : Math.max(Math.min(W / 76, H / 50), Math.min(W, H) / (2 * m + 3)), hors = (W, H) => { if (neuf) return n >= 1e6; const u = t(W, H); return Math.abs(x) * u > W / 2 + 2 * u || Math.abs(y) * u > H / 2 + 2 * u; }, r = $('p-fourmi-v'), VIT = [2, 20, 200, 1500, 6000]; let reste = 0;
  const debut = () => { raz(); while (n < (neuf ? fin() : 8000)) un(); }; debut(); r.dataset.txt = `${nb(VIT[+r.value])} pas par seconde`;
  const F = figure('p-fourmi', { fini: hors, pas: (W, H, dt) => { for (reste += dt * VIT[+r.value]; reste >= 1; reste--) { if (hors(W, H)) return false; un(); } }, actions: { pas: () => { un(); return 'stop'; }, fin: () => { raz(); while (n < fin()) un(); return 'stop'; }, raz: () => { raz(); return 'stop'; } },
    choix: v => { neuf = v === '9'; $('p-fourmi').querySelector('[data-a="fin"]').textContent = `Aller à ${nb(fin())} pas`; debut(); },
    dessine: (c, W, H) => { const u = t(W, H), X = a => W / 2 + (neuf ? 0 : 4 * Math.min(W / 76, H / 50)) + a * u, Y = b => H / 2 - b * u; c.fillStyle = NUIT; N.forEach(q => { const [a, b] = q.split(',').map(Number); c.fillRect(X(a) - u / 2, Y(b) - u / 2, u + .3, u + .3); }); const s = Math.max(5, u * .8), a = X(x), b = Y(y); c.fillStyle = GREN; c.beginPath(); c.moveTo(a + dx * s, b - dy * s); c.lineTo(a - dx * s * .8 - dy * s * .7, b + dy * s * .8 - dx * s * .7); c.lineTo(a - dx * s * .8 + dy * s * .7, b + dy * s * .8 + dx * s * .7); c.fill(); return `$${nb(n)}$ pas, $${nb(N.size)}$ case${N.size > 1 ? 's' : ''} noire${N.size > 1 ? 's' : ''}. La flèche grenat est la fourmi, elle indique sa direction.`; } });
  r.oninput2 = () => { r.dataset.txt = `${nb(VIT[+r.value])} pas par seconde`; };
}

/* Mandelbrot et Julia : deux cartes de même taille, celle de gauche choisit c */
if (document.querySelector('#p-mandel, [data-julia]')) {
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

  /* Fils de calcul : chaque image est découpée en bandes ; sans eux, le même calcul se fait ici, par petits morceaux */
  const file = [], fils = [];
  const donne = f => { if (f.t || !file.length) return; f.t = file.shift(); f.envoie(f.t); }, pousse = () => { if (!fils.length) demarre(); fils.forEach(donne); };
  const recu = (f, D) => { const t = f.t; f.t = null; t.fin(new ImageData(D, t.w, t.h)); donne(f); };
  const local = f => { f.envoie = t => setTimeout(() => { if (f.t === t) recu(f, bande(t.d)); }); };
  const demarre = () => {
    const n = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)); let url = null; try { url = URL.createObjectURL(new Blob([`${bande};onmessage=e=>{const D=bande(e.data);postMessage(D,[D.buffer])}`], { type: 'text/javascript' })); } catch { }
    for (let i = 0; i < n; i++) { const f = { t: null }; fils.push(f); try { const w = new Worker(url); f.envoie = t => w.postMessage(t.d); w.onmessage = e => recu(f, e.data); w.onerror = e => { e.preventDefault(); if (f.mort) return; f.mort = 1; w.terminate(); local(f); if (f.t) f.envoie(f.t); }; } catch { local(f); } }
  };
  // Découpe un calcul en bandes de ht lignes ; fin(image, y, dernière)
  const decoupe = (qui, u, w, h, p, ht, N, julia, fin) => { let reste = Math.ceil(h / ht); for (let y = 0; y < h; y += ht) { const k = Math.min(ht, h - y); file.push({ qui, w, h: k, d: { x0: u.x - (w / 2 - .5) * p, y0: u.y + (h / 2 - y - .5) * p, p, w, h: k, N, julia }, fin: I => fin(I, y, !--reste) }); } pousse(); };

  /* Une carte du plan complexe : zoom à la molette, déplacement à la souris, clic. o.julia() donne c, ou null pour l'ensemble de Mandelbrot */
  const carte = (cm, o) => {
    const moi = {}, entier = () => ({ x: o.x0, y: 0, z: 1 }); let v = entier(), img = null, tours = 0;
    const pas = u => u.z * Math.max(o.large / cm.width, o.haut / cm.height), iter = u => Math.round(400 - 260 * Math.log10(u.z));
    // `img` garde l'image sans le repère, avec la vue qu'elle représente ; elle est étirée en attendant le calcul
    const place = (g, source, u, p) => { const q = pas(v); g.drawImage(source, cm.width / 2 + (u.x - v.x) / q - source.width * p / q / 2, cm.height / 2 - (u.y - v.y) / q - source.height * p / q / 2, source.width * p / q, source.height * p / q); };
    const montre = () => { if (!img) return; const g = cm.getContext('2d'), p = pas(v); g.drawImage(img, 0, 0); o.dessus(g, x => cm.width / 2 + (x - v.x) / p, y => cm.height / 2 - (y - v.y) / p, cm.width / cm.clientWidth); };
    let prevue = 0; const bientot = () => { if (!prevue) prevue = requestAnimationFrame(() => { prevue = 0; montre(); }); };
    let ebauche = false, encore = false;
    const calcule = () => {
      if (!img) return; if (ebauche) { encore = true; return; } // une ébauche est en cours : la suivante partira de la dernière vue
      const t0 = ++tours, u = { ...v }, p = pas(u), W = cm.width, H = cm.height, N = iter(u), J = o.julia(), w = Math.ceil(W / 4), h = Math.ceil(H / 4), petit = toileDe(w, h); for (let i = file.length; i--;) if (file[i].qui === moi) file.splice(i, 1); ebauche = true; encore = false;
      decoupe(moi, u, w, h, 4 * p, 12, N, J, (I, y, dernier) => {
        petit.getContext('2d').putImageData(I, 0, y); if (!dernier) return;
        ebauche = false; if (W !== cm.width || H !== cm.height) return calcule();
        if (encore) { place(img.getContext('2d'), petit, u, 4 * p); bientot(); return calcule(); }
        place(img.getContext('2d'), petit, u, 4 * p); bientot();
        decoupe(moi, u, W, H, p, 16, N, J, (K, y) => { if (t0 !== tours) return; img.getContext('2d').putImageData(K, 0, y); bientot(); });
      });
    };
    const bt = a => o.boutons.querySelector(`[data-a="${a}"]`), etat = () => { bt('plus').disabled = v.z <= RAP; bt('moins').disabled = bt('tout').disabled = v.z >= 1; o.zoom(v.z); };
    const vers = (x, y, z) => {
      const a = v, q = pas(a), avant = toileDe(cm.width, cm.height); z = Math.max(RAP, Math.min(1, z)); v = z === 1 ? entier() : { x: Math.max(-2.3, Math.min(o.xmax, x)), y: Math.max(-1.5, Math.min(1.5, y)), z };
      avant.getContext('2d').drawImage(img, 0, 0); const g = img.getContext('2d'); g.fillStyle = '#eef1f2'; g.fillRect(0, 0, cm.width, cm.height); place(g, avant, a, q); bientot(); etat(); calcule();
    };
    // Zoom autour du point (X, Y) du canevas, qui reste en place
    const autour = (X, Y, k) => { const p = pas(v), z = Math.max(RAP, Math.min(1, v.z * k)), dx = (X - cm.width / 2) * p, dy = (Y - cm.height / 2) * p, f = z / v.z; vers(v.x + dx * (1 - f), v.y - dy * (1 - f), z); };
    const ici = e => { const r = cm.getBoundingClientRect(), k = cm.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
    // Molette : seulement si la souris a bougé sur l'image, pour ne pas bloquer le défilement de la page ; en vue entière, reculer fait défiler la page
    let armee = false; addEventListener('scroll', () => { armee = false; }, { passive: true });
    cm.addEventListener('wheel', e => { if (!armee && !document.fullscreenElement || e.deltaY > 0 && v.z >= 1 || !e.deltaY) return; e.preventDefault(); const d = e.deltaY * [1, 33, 400][e.deltaMode]; autour(...ici(e), Math.exp(Math.max(-240, Math.min(240, d)) * (e.ctrlKey ? .01 : .0022))); }, { passive: false });
    // Souris : glisser déplace, un simple clic choisit un point. Doigt : un appui choisit un point, deux doigts zooment et déplacent
    let gl = null, glisse = false, pince = null;
    cm.onpointerdown = e => { if (e.pointerType === 'touch' || e.button) return; gl = { X: e.clientX, Y: e.clientY, v, bouge: false }; cm.setPointerCapture(e.pointerId); };
    cm.onpointermove = e => { if (e.movementX || e.movementY) armee = true; if (!gl) return; const dx = e.clientX - gl.X, dy = e.clientY - gl.Y; if (!gl.bouge && Math.hypot(dx, dy) < 5) return; gl.bouge = true; if (v.z >= 1) return; cm.style.cursor = 'grabbing'; const p = pas(v) * cm.width / cm.clientWidth; vers(gl.v.x - dx * p, gl.v.y + dy * p, v.z); };
    cm.onpointerup = cm.onpointercancel = () => { if (gl) glisse = gl.bouge; gl = null; cm.style.cursor = ''; };
    cm.onclick = e => { if (glisse) { glisse = false; return; } const [X, Y] = ici(e), p = pas(v); o.clic([v.x + (X - cm.width / 2) * p, v.y - (Y - cm.height / 2) * p]); };
    const deux = t => { const [a, b] = [ici(t[0]), ici(t[1])]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
    cm.addEventListener('touchstart', e => { if (e.touches.length === 2) { pince = deux(e.touches); e.preventDefault(); } }, { passive: false });
    cm.addEventListener('touchmove', e => { if (e.touches.length !== 2 || !pince) return; e.preventDefault(); const n = deux(e.touches), p = pas(v), k = pince[2] / Math.max(1, n[2]), z = Math.max(RAP, Math.min(1, v.z * k)), q = p * z / v.z; vers(v.x + (pince[0] - cm.width / 2) * p - (n[0] - cm.width / 2) * q, v.y - (pince[1] - cm.height / 2) * p + (n[1] - cm.height / 2) * q, z); pince = n; }, { passive: false });
    cm.addEventListener('touchend', () => { pince = null; });
    cm.onkeydown = e => { const k = { '+': .6, '=': .6, '-': 1 / .6 }[e.key], d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) autour(cm.width / 2, cm.height / 2, k); else if (d && v.z < 1) vers(v.x + d[0] * 60 * pas(v), v.y + d[1] * 60 * pas(v), v.z); else return; e.preventDefault(); };
    bt('plus').onclick = () => { const [x, y] = o.cible(); vers(x, y, v.z / 3); }; bt('moins').onclick = () => vers(v.x, v.y, v.z * 3); bt('tout').onclick = () => vers(0, 0, 1);
    let taille = ''; new ResizeObserver(() => {
      const W = cm.clientWidth, H = cm.clientHeight, t = W + '/' + H; if (!W || t === taille) return; taille = t;
      cm.width = Math.round(W * net()); cm.height = Math.round(H * net()); img = toileDe(cm.width, cm.height); const g = img.getContext('2d'); g.fillStyle = '#eef1f2'; g.fillRect(0, 0, cm.width, cm.height); etat(); calcule();
    }).observe(cm);
    return { bientot, neuf: () => { v = entier(); if (img) etat(); calcule(); }, refait: calcule };
  };

  const mj = $('p-mandel'); let montreC = () => { };
  if (mj) {
    const [fm, fj] = mj.querySelectorAll('figure'), [dc, dz] = mj.querySelectorAll('.dit'), nomC = mj.querySelector('.nomc'), paire = mj.querySelector('.paire'), plein = mj.querySelector('[data-a="plein"]');
    let c = [-.122561, .744862], z0 = null, zm = 1, zj = 1;
    // Nombre complexe arrondi, précédé de = ou de ≈
    const cpx = ([a, b], k) => { const r = v => dec(v, k).replace(/,?0+$/, ''), A = r(a), B = r(Math.abs(b)), nul = s => s === '' || s === '-' || s === '0' || s === '-0', im = nul(B) ? '' : (b < 0 ? '-' : nul(A) ? '' : '+') + (B === '1' ? '' : B + '\\,') + '\\mathrm i', ex = Math.abs(+a.toFixed(k) - a) + Math.abs(+b.toFixed(k) - b) < 1e-15; return (ex ? '=' : '\\approx ') + ((nul(A) ? '' : A) + im || '0'); }, chif = z => Math.min(14, Math.max(3, 3 + Math.ceil(-Math.log10(z))));
    // Premiers termes de la suite, arrêtés dès que la suite est sûre de s'échapper
    const suite = (z, n) => { let [x, y] = z; const r = Math.max(2, Math.hypot(...c)), L = [z]; while (L.length <= n && x * x + y * y <= r * r) { [x, y] = [x * x - y * y + c[0], 2 * x * y + c[1]]; L.push([x, y]); } return [L, x * x + y * y > r * r]; };
    const texte = () => {
      Formules.ecrit(nomC, `Ensemble de Julia rempli $K_c$ pour $c${cpx(c, chif(zm))}$`);
      const [L, f] = suite([0, 0], 2000), n = L.length - 1; Formules.ecrit(dc, f ? `Pour ce nombre $c$, la suite de premier terme $0$ n’est pas bornée ($|z_{${n}}|>${Math.hypot(...c) > 2 ? '|c|' : '2'}$) : $c$ n’appartient pas à $\\mathcal M$.` : 'Pour ce nombre $c$, les $2\\,000$ premiers termes de la suite partie de $0$ ont un module inférieur ou égal à $2$ : on considère que $c$ appartient à $\\mathcal M$, sans en être tout à fait sûr.');
      if (!z0) return Formules.ecrit(dz, 'Cliquez sur l’ensemble $K_c$ (ou à côté) pour choisir $z_0$ : les premiers termes de la suite s’affichent, reliés par des segments.');
      const [M, g] = suite(z0, 2000), m = M.length - 1; Formules.ecrit(dz, `Pour $z_0${cpx(z0, chif(zj))}$, ` + (g ? `on a $|z_{${m}}|>${Math.hypot(...c) > 2 ? '|c|' : '2'}$ : la suite n’est pas bornée, donc $z_0$ n’appartient pas à $K_c$.` : `aucun des $2\\,000$ premiers termes n’a un module supérieur à $${Math.hypot(...c) > 2 ? '|c|' : '2'}$ : on considère que $z_0$ appartient à $K_c$.`));
    };
    const rond = (g, X, Y, r) => { for (const [k, s] of [['#fff', 8], [GREN, 6]]) { g.lineWidth = 2 * r; g.strokeStyle = k; g.beginPath(); g.arc(X, Y, s * r, 0, 7); g.stroke(); } };
    const M = carte(fm.querySelector('canvas'), { x0: -.7, xmax: 1, large: 2.9, haut: 2.5, julia: () => null, boutons: fm, cible: () => c, zoom: z => { zm = z; texte(); }, clic: p => { c = p; z0 = null; M.bientot(); J.refait(); texte(); }, dessus: (g, X, Y, r) => rond(g, X(c[0]), Y(c[1]), r) });
    const J = carte(fj.querySelector('canvas'), { x0: 0, xmax: 2.3, large: 3.3, haut: 2.7, julia: () => c, boutons: fj, cible: () => z0 || [0, 0], zoom: z => { zj = z; texte(); }, clic: p => { z0 = p; J.bientot(); texte(); },
      dessus: (g, X, Y, r) => { if (!z0) return; const L = suite(z0, 80)[0]; for (const [k, s] of [['#ffffffd0', 3.4], [GREN, 1.4]]) { g.strokeStyle = k; g.lineWidth = s * r; g.beginPath(); L.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.stroke(); } L.slice(1).forEach(([x, y]) => { for (const [k, s] of [['#fff', 4.4], [GREN, 3.2]]) { g.fillStyle = k; g.beginPath(); g.arc(X(x), Y(y), s * r, 0, 7); g.fill(); } }); rond(g, X(z0[0]), Y(z0[1]), r); } });
    montreC = q => { c = q; z0 = null; M.neuf(); J.neuf(); texte(); mj.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    if (paire.requestFullscreen && document.fullscreenEnabled) { plein.onclick = () => document.fullscreenElement ? document.exitFullscreen() : paire.requestFullscreen().catch(() => { plein.hidden = true; }); } else plein.hidden = true;
  }

  /* Images fixes d'un ensemble de Julia, calculées quand elles arrivent à l'écran */
  document.querySelectorAll('canvas[data-julia]').forEach(cv => {
    const c = cv.dataset.julia.split(',').map(Number), L = +cv.dataset.large || 3.3; let taille = '';
    const fait = () => { const W = cv.clientWidth, H = cv.clientHeight, t = W + '/' + H; if (!W || t === taille) return; taille = t; const w = cv.width = Math.round(W * net()), h = cv.height = Math.round(H * net()); decoupe(cv, { x: 0, y: 0 }, w, h, L / w, 24, 400, c, (I, y) => { if (cv.width === w && cv.height === h) cv.getContext('2d').putImageData(I, 0, y); }); };
    new IntersectionObserver((e, ob) => { if (e.some(x => x.isIntersecting)) { ob.disconnect(); new ResizeObserver(fait).observe(cv); } }, { rootMargin: '300px' }).observe(cv);
  });
  document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => montreC(b.dataset.c.split(',').map(Number)));
}

/* Planche de Galton : chaque bille est suivie du premier clou jusqu'à sa case, où elle reste. Les piles de billes forment l'histogramme. */
const gz = $('p-galton');
if (gz) {
  const cv = gz.querySelector('canvas'), dit = gz.querySelector('.dit'), rn = $('p-galton-n'), rp = $('p-galton-p'), rv = $('p-galton-v'), b = a => gz.querySelector(`[data-a="${a}"]`), go = b('go');
  const VIT = [.5, 1, 2, 5], RANG = .42, MAX = 2000; // RANG : durée en secondes entre deux rangées, à la vitesse 1
  let n, p, cases, N, B, flux = false, attente = 0, rq = 0, avant = 0, suivie = null, loi;
  const vide = () => { n = +rn.value; p = +rp.value; cases = Array(n + 1).fill(0); N = 0; B = []; suivie = null; attente = 0; loi = [1]; for (let j = 0; j < n; j++) loi = Array.from({ length: j + 2 }, (_, k) => (loi[k - 1] || 0) * p + (loi[k] || 0) * (1 - p)); };
  const tire = () => Array.from({ length: n }, () => al() < p ? 1 : 0), somme = (s, r) => s.slice(0, r).reduce((x, y) => x + y, 0);
  const lache = seule => { const q = { s: tire(), r: -1, t: 0 }; B.push(q); if (seule) suivie = q; };
  const geo = (W, H) => {
    const u = Math.min((W - 12) / (n + 1), 84), h0 = 58, bas = H - 50, v = (H * .56 - h0) / n, R = Math.min(u * .2, v * .27, 10), q = Math.max(2.5, R * .5), X = (r, d) => W / 2 + (d - r / 2) * u, Y = r => h0 + r * v, yc = Y(n - 1) + v * .75, l = u - 6;
    // Pile : m billes par ligne, de diamètre d ; elles rapetissent quand la pile la plus haute ne tient plus
    const haut = Math.max(1, ...cases.map((x, k) => x + B.filter(z => z.k === k).length), N >= 100 ? Math.ceil(N * Math.max(...loi)) : 0); let m = Math.max(1, Math.round(l / (2 * R))); while (Math.ceil(haut / m) * l / m > bas - yc - 8) m++; const d = l / m;
    const place = (k, i) => [X(n, k) - l / 2 + (i % m + .5) * d, bas - (Math.floor(i / m) + .5) * d];
    const contact = (s, r) => { const e = (s[r] ? 1 : -1) * .45 * (R + q); return [X(r, somme(s, r)) + e, Y(r) - Math.sqrt((R + q) ** 2 - e * e)]; };
    return { u, v, R, q, X, Y, yc, bas, l, m, d, place, contact, a: 1.1 * v, g: 4.2 * v };
  };
  // Position d'une bille ; renvoie aussi true quand elle est arrivée au bout de l'étape en cours
  const ou = (z, G) => {
    if (z.r < 0) { const [x, y] = G.contact(z.s, 0); return [G.X(0, 0) + (x - G.X(0, 0)) * z.t * z.t, 14 + (y - 14) * z.t * z.t, G.R, z.t >= 1]; }
    const [x0, y0] = G.contact(z.s, z.r);
    if (z.r < n - 1) { const [x1, y1] = G.contact(z.s, z.r + 1), t = Math.min(1, z.t); return [x0 + (x1 - x0) * t, y0 - G.a * t + (y1 - y0 + G.a) * t * t, G.R, z.t >= 1]; }
    const [x2, y2] = G.place(z.k, z.i), xm = G.X(n, z.k), t = z.t, y = Math.min(y2, y0 - G.a * t + G.g / 2 * t * t), e = Math.max(0, Math.min(1, (y - G.yc) / Math.max(1, y2 - G.yc))); return [t < 1 ? x0 + (xm - x0) * t : xm + (x2 - xm) * Math.max(e, 0), y, G.R + (G.d / 2 - G.R) * e, t >= 1 && y >= y2];
  };
  const etape = (z, G) => { if (z.r === n - 1) { cases[z.k]++; N++; z.fin = true; return; } z.r++; z.t = Math.max(0, z.t - 1); if (z.r === n - 1) { z.k = somme(z.s, n); z.i = cases[z.k] + B.filter(q => q !== z && q.k === z.k).length; } };
  const avance = (dt, W, H) => {
    const k = dt * VIT[+rv.value] / RANG; if (flux) { attente -= k; if (attente <= 0) { if (N + B.length < MAX) lache(); else flux = false; attente = 1.9; } }
    for (const z of B) { z.t += k; for (let i = 0; i < 4 && !z.fin; i++) { const G = geo(W, H); if (!ou(z, G)[3]) break; etape(z, G); } } B = B.filter(z => !z.fin);
  };
  const phrase = () => {
    if (suivie) { const z = suivie, f = Math.max(0, Math.min(n, z.fin ? n : z.r + 1)), s = z.s.slice(0, f), k = somme(z.s, n); return (f ? `Rebonds : ${s.map(x => x ? 'droite' : 'gauche').join(', ')}. ` : 'La bille tombe vers le premier clou. ') + (f === n ? `La bille est partie $${k}$ fois à droite${z.fin ? ` : elle est dans la case $${k}$` : ` : elle va dans la case $${k}$`}.` : ''); }
    if (!N) return flux ? 'Les premières billes tombent.' : 'La planche est vide.'; const moy = cases.reduce((s, q, k) => s + q * k, 0) / N;
    return `$${nb(N)}$ bille${N > 1 ? 's' : ''} dans les cases. Numéro de case moyen : $${dec(moy, 2)}$ (espérance : $np=${dec(n * p, 2)}$).` + (N >= 100 ? ' Les traits grenat indiquent les effectifs prévus par la loi binomiale.' : '');
  };
  const peint = toile(cv, (c, W, H) => {
    const G = geo(W, H), { X, Y, u, R, q, yc, bas, l, m, d } = G, T = "KaTeX_Main,'STIX Two Text',serif";
    // Entonnoir, clous et cloisons des cases
    c.strokeStyle = ENC; c.lineWidth = 1.4; c.beginPath(); for (const e of [-1, 1]) { c.moveTo(W / 2 + e * (R * 5 + 6), 1); c.lineTo(W / 2 + e * (R + 4), 20); c.lineTo(W / 2 + e * (R + 4), 28); } c.stroke();
    c.fillStyle = '#6b7f96'; for (let r = 0; r < n; r++) for (let k = 0; k <= r; k++) { c.beginPath(); c.arc(X(r, k), Y(r), q, 0, 7); c.fill(); }
    c.lineWidth = 1.2; c.beginPath(); for (let k = 0; k <= n + 1; k++) { const x = X(n, k) - u / 2; c.moveTo(x, yc); c.lineTo(x, bas); } c.moveTo(X(n, 0) - u / 2, bas); c.lineTo(X(n, n) + u / 2, bas); c.stroke();
    // Barres de l'histogramme, remplies par les billes
    c.fillStyle = '#d5e0eb'; cases.forEach((z, k) => c.fillRect(X(n, k) - l / 2, bas - z / m * d, l, z / m * d));
    c.fillStyle = BLEU; c.beginPath(); cases.forEach((z, k) => { for (let i = 0; i < z; i++) { const [x, y] = G.place(k, i), r = d / 2 * .9; c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } }); c.fill();
    if (N >= 100) { c.strokeStyle = GREN; c.lineWidth = 2.4; c.beginPath(); loi.forEach((x, k) => { const y = bas - N * x / m * d; c.moveTo(X(n, k) - u / 2 + 1, y); c.lineTo(X(n, k) + u / 2 - 1, y); }); c.stroke(); }
    // Numéros des cases et effectifs
    c.textAlign = 'center'; const f = Math.min(17, u * .5); cases.forEach((z, k) => { c.fillStyle = ENC; c.font = `${f}px ${T}`; c.fillText(k, X(n, k), bas + 18); c.fillStyle = BLEU; c.font = `${Math.min(15, u * .42)}px ${T}`; c.fillText(z, X(n, k), bas + 39); });
    if (X(n, 0) - u / 2 > 74) { c.textAlign = 'right'; c.font = "15px 'STIX Two Text',serif"; c.fillStyle = ENC; c.fillText('Case', X(n, 0) - u / 2 - 12, bas + 18); c.fillStyle = BLEU; c.fillText('Billes', X(n, 0) - u / 2 - 12, bas + 39); }
    // Trajet de la bille lâchée seule
    if (suivie) { const z = suivie; c.strokeStyle = GREN; c.lineWidth = 1.6; c.beginPath(); c.moveTo(W / 2, 14); const fin = z.fin ? n - 1 : z.r; for (let r = -1; r <= fin; r++) { const e = { ...z, r }; for (let i = 0; i <= 14; i++) { e.t = r === fin && !z.fin ? z.t * i / 14 : r === n - 1 ? i / 14 : i / 14; const w = ou(e, G); c.lineTo(w[0], w[1]); } } if (z.fin) { const w = G.place(z.k, z.i); c.lineTo(X(n, z.k), G.yc + 4); c.lineTo(...w); } c.stroke(); if (z.fin) { const w = G.place(z.k, z.i); c.fillStyle = GREN; c.beginPath(); c.arc(w[0], w[1], d / 2 * .9, 0, 7); c.fill(); } }
    for (const z of B) { const [x, y, r] = ou(z, G); c.fillStyle = z === suivie ? GREN : BLEU; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    Formules.ecrit(dit, phrase()); go.textContent = flux ? 'Arrêter' : 'Lâcher des billes en continu'; b('cent').disabled = N + B.length + 100 > MAX;
  });
  const tour = t => { const dt = avant ? Math.min(.05, (t - avant) / 1000) : 0; avant = t; if (cv.clientWidth) avance(dt, cv.clientWidth, cv.clientHeight); rq = B.length || flux ? requestAnimationFrame(tour) : 0; peint(); }, marche = () => { if (!rq) { avant = 0; rq = requestAnimationFrame(tour); } };
  go.onclick = () => { flux = !flux; if (flux) { suivie = null; attente = 0; } marche(); peint(); };
  b('une').onclick = () => { flux = false; if (N + B.length < MAX) lache(true); marche(); };
  b('cent').onclick = () => { suivie = null; for (let i = 0; i < 100; i++) { cases[somme(tire(), n)]++; N++; } const d = {}; B.forEach(z => { if (z.k !== undefined) { d[z.k] = d[z.k] || 0; z.i = cases[z.k] + d[z.k]++; } }); peint(); };
  b('raz').onclick = () => { flux = false; vide(); peint(); };
  const txt = () => { rv.dataset.txt = ['lente', 'normale', 'rapide', 'très rapide'][+rv.value]; }; txt();
  for (const [r, f] of [[rn, vide], [rp, vide], [rv, txt]]) { const o = r.closest('label').querySelector('output'), m = () => Formules.note(o, r.dataset.txt || r.value.replace('.', ',')); r.oninput = () => { f(); m(); peint(); }; m(); }
  vide();
  // Une première bille tombe quand la figure arrive à l'écran
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); if (!N && !B.length) { lache(true); marche(); } } }, { threshold: .6 }); o.observe(cv); }
}

/* Diagramme de Feigenbaum : à gauche les termes de la suite, à droite le diagramme (points calculés une fois, gardés en image) */
if ($('p-feig')) {
  const ra = $('p-feig-a'), ru = $('p-feig-u'), f = (a, x) => a * x * (1 - x), CADRE = [3.42, 3.68, .26, .74];
  // a min, a max, u min, u max, pas du curseur, valeur de a au départ, graduations de a et de u
  const VUES = { droite: [2.9, 4, 0, 1, .01, 3.2, [3, 3.5, 4], [0, .5, 1]], tout: [0, 4, 0, 1, .01, 2.6, [0, 1, 2, 3, 4], [0, .5, 1]], zoom: [...CADRE, .001, 3.5, [3.45, 3.5, 3.55, 3.6, 3.65], [.3, .5, .7]] };
  let vue = 'droite', img = null, cle = '', zone = null, reste = 0, trace = false, dit = '', cleDit = '';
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
  const F = figure('p-feig', {
    // Lancer : a augmente et le diagramme se construit au fur et à mesure, de la gauche vers la droite
    fini: () => +ra.value >= +ra.max || !trace, pas: (W, H, dt) => { for (reste += dt * 8; reste >= 1; reste--) regle(+ra.value + +ra.step); if (+ra.value < +ra.max) return; trace = false; return false; },
    actions: { raz: () => { trace = true; reste = 0; regle(ra.min); }, tout: () => { trace = false; return 'stop'; } },
    choix: v => { vue = v; trace = false; const [a0, a1, , , s, d] = VUES[v], a = +ra.value; ra.min = a0; ra.max = a1; ra.step = s; regle(a >= a0 && a <= a1 && v !== 'zoom' ? a : d); },
    dessine: (c, W, H) => {
      const a = +ra.value, u = +ru.value, large = W > 700, m = large ? 40 : 30, [a0, a1, u0, u1, , , ga, gu] = VUES[vue], haut = 46, bas = H - 62;
      // Les deux graphiques ont la même échelle verticale : une valeur de u_n est à la même hauteur des deux côtés
      const G = [m, haut, W * (large ? .42 : .4) - m - 8, bas - haut], x1 = G[0] + G[2] + (large ? 78 : 40), B = [x1, haut, W - x1 - (large ? 26 : 16), bas - haut];
      const U = v => B[0] + (v - a0) / (a1 - a0) * B[2], V = v => haut + (u1 - v) / (u1 - u0) * (bas - haut), Q = large ? 16 : 13, T = `${Q - 1}px KaTeX_Main,'STIX Two Text',serif`, TI = `italic ${Q + 1}px KaTeX_Math,'STIX Two Text',serif`, TX = `${Q}px 'STIX Two Text',serif`;
      const lettre = (s, i, x, y) => { c.textAlign = 'left'; c.font = TI; c.fillText(s, x, y); if (i) { const q = c.measureText(s).width; c.font = `italic ${Q - 4}px KaTeX_Math,serif`; c.fillText(i, x + q, y + 4); } };
      const axes = ([x, y, w, h], gx, X) => { c.strokeStyle = ENC; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); gx.forEach(([v]) => { c.moveTo(X(v), y + h); c.lineTo(X(v), y + h + 5); }); gu.forEach(v => { c.moveTo(x - 5, V(v)); c.lineTo(x, V(v)); }); c.stroke(); c.fillStyle = ENC; c.font = T; c.textAlign = 'center'; gx.forEach(([v, t]) => c.fillText(t, X(v), y + h + 21)); c.textAlign = 'right'; gu.forEach(v => c.fillText(fr(v), x - 8, V(v) + 5)); };
      // Suite : les premiers termes, une coupure, puis les termes de rang 1 000 et suivants
      const P = large ? 30 : 12, D = large ? 24 : 12, X = n => G[0] + 8 + n / (P + D + 4) * (G[2] - 14), Z = P + 4, S = [u]; while (S.length < 1001 + D) S.push(f(a, S.at(-1)));
      c.save(); c.beginPath(); c.rect(0, haut - 6, W, bas - haut + 12); c.clip();
      // Diagramme
      const r = Math.min(2, devicePixelRatio || 1), I = image(Math.round(B[2] * r), Math.round(B[3] * r)), part = trace ? Math.max(1, Math.min(I.width, Math.round((a - a0) / (a1 - a0) * I.width))) : I.width;
      c.drawImage(I, 0, 0, part, I.height, B[0], B[1], B[2] * part / I.width, B[3]);
      // Traits horizontaux : des derniers termes vers la verticale d'abscisse a
      const fin = S.slice(1000), dist = []; fin.forEach((v, n) => { if (v < u0 - 1e-9 || v > u1 + 1e-9) return; const q = dist.find(w => Math.abs(w[0] - v) < (u1 - u0) / 500); q ? q[1] = Math.max(q[1], n) : dist.push([v, n]); });
      c.strokeStyle = GREN; c.lineWidth = 1; c.setLineDash([5, 4]); c.globalAlpha = dist.length > 8 ? .3 : .85; c.beginPath(); dist.forEach(([v, n]) => { c.moveTo(X(Z + n), V(v)); c.lineTo(U(a), V(v)); }); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      c.strokeStyle = '#9db4cc'; c.beginPath(); S.slice(0, P + 1).forEach((v, n) => c[n ? 'lineTo' : 'moveTo'](X(n), V(v))); c.stroke(); c.strokeStyle = '#c98d97'; c.beginPath(); fin.forEach((v, n) => c[n ? 'lineTo' : 'moveTo'](X(Z + n), V(v))); c.stroke();
      const pts = (L, x, k) => { c.fillStyle = k; L.forEach((v, n) => { c.beginPath(); c.arc(x(n), V(v), large ? 3 : 2.3, 0, 7); c.fill(); }); }; pts(S.slice(0, P + 1), X, BLEU); pts(fin, n => X(Z + n), GREN);
      c.strokeStyle = GREN; c.lineWidth = 1.2; c.beginPath(); c.moveTo(U(a), haut); c.lineTo(U(a), bas); c.stroke(); c.fillStyle = GREN; dist.forEach(([v]) => { c.beginPath(); c.arc(U(a), V(v), large ? 4 : 3, 0, 7); c.fill(); }); c.restore();
      if (vue !== 'zoom' && !trace) { c.strokeStyle = GREN; c.lineWidth = 1; c.strokeRect(U(CADRE[0]), V(CADRE[3]), U(CADRE[1]) - U(CADRE[0]), V(CADRE[2]) - V(CADRE[3])); }
      axes(G, large ? [[0, '0'], [10, '10'], [20, '20'], [30, '30'], [Z, '1000'], [Z + 20, '1020']] : [[0, '0'], [10, '10'], [Z + 2, '1000']], X); axes(B, ga.map(v => [v, fr(v)]), U); zone = B;
      c.fillStyle = '#fff'; const xc = (X(P) + X(Z)) / 2; c.fillStyle = '#f4f2ec'; c.fillRect(xc - 4, bas - 6, 8, 12); c.strokeStyle = ENC; c.beginPath(); for (const e of [-4, 4]) { c.moveTo(xc + e - 3, bas + 6); c.lineTo(xc + e + 3, bas - 6); } c.stroke();
      c.fillStyle = ENC; lettre('u', 'n', G[0] - 6, haut - 14); lettre('u', 'n', B[0] - 6, haut - 14); lettre('n', '', G[0] + G[2] - 4, bas + 42); lettre('a', '', B[0] + B[2] - 6, bas + 42);
      // Titres ; ce qui est entre $…$ est en italique mathématique
      const titre = (s, x) => { const L = s.split('$').map((t, i) => [t, i % 2 ? TI : TX]), l = L.map(([t, f]) => { c.font = f; return c.measureText(t).width; }); x -= l.reduce((p, q) => p + q, 0) / 2; c.textAlign = 'left'; L.forEach(([t, f], i) => { c.font = f; c.fillText(t, x, 20); x += l[i]; }); };
      titre(large ? 'La suite pour la valeur de $a$ choisie' : 'La suite', G[0] + G[2] / 2 + 10); titre(large ? 'Le diagramme : une verticale par valeur de $a$' : 'Le diagramme', B[0] + B[2] / 2);
      return phrase(a, u);
    } });
  ra.addEventListener('pointerdown', () => { trace = false; F.stop(); });
  // Cliquer ou glisser sur le diagramme choisit a
  const vers = e => { const q = F.cv.getBoundingClientRect(), [x, , w] = zone, [a0, a1] = VUES[vue]; trace = false; regle(a0 + Math.max(0, Math.min(1, (e.clientX - q.left - x) / w)) * (a1 - a0)); F.peint(); }, dans = e => { const q = F.cv.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top; return zone && x > zone[0] - 8 && x < zone[0] + zone[2] + 8 && y > zone[1] - 8 && y < zone[1] + zone[3] + 8; };
  let tire = false; F.cv.style.touchAction = 'pan-y'; F.cv.onpointerdown = e => { if (!dans(e)) return; F.stop(); tire = true; F.cv.setPointerCapture(e.pointerId); vers(e); }; F.cv.onpointermove = e => { F.cv.style.cursor = tire || dans(e) ? 'ew-resize' : ''; if (tire) vers(e); }; F.cv.onpointerup = F.cv.onpointercancel = () => { tire = false; };
}

}
