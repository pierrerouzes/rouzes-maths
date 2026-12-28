// Figures à manipuler (SVG) et rosace de progression (canvas)
const Figures = (() => {
  const LIM = '\\lim_{x\\to +\\infty}f(x)=';
  const F = {
    ell: { nom: 'Limite finie en +∞', x: [0, 20], y: [-.6, 4.6], f: x => 2 + 2.5 * Math.exp(-x / 6) * Math.cos(1.5 * x), s: ['ε', .12, 1.6, .02, .6], tex: LIM + '\\ell',
      band: e => [2 - e, 2 + e], lab: e => [[2, 'ℓ'], [2 + e, 'ℓ + ε'], [2 - e, 'ℓ − ε']], dit: (e, z) => `Dès que $x$ dépasse $${n(z[0][0])}$, la courbe ne sort plus de la bande. Rétrécis-la : on trouve toujours un réel $x_0$.` },
    inf: { nom: 'Limite +∞ en +∞', x: [0, 20], y: [-.8, 10], f: x => .024 * x * x + .9 * Math.sin(1.1 * x) + .9, s: ['A', 1, 8.5, .05, 4], tex: LIM + '+\\infty',
      band: a => [a, 99], lab: a => [[a, 'A']], dit: (a, z) => `Dès que $x$ dépasse $${n(z[0][0])}$, $f(x)$ reste au-dessus de $A$. Montez $A$ aussi haut que vous voulez : ça finit toujours par arriver.` },
    a: { nom: 'Limite +∞ en un réel', x: [-1, 5], y: [-.8, 12], f: x => 1 / ((x - 2) ** 2), s: ['A', 1, 11, .1, 4], tex: '\\lim_{x\\to a}f(x)=+\\infty', as: 2,
      band: a => [a, 99], lab: a => [[a, 'A']], dit: (a, z) => `Il suffit que $x$ soit à moins de $${n(1 / Math.sqrt(a), 2)}$ de $a$. La droite d’équation $x=a$ est asymptote verticale.` },
    exp: { nom: 'Croissances comparées', x: [0, 24], y: null, f: (x, k) => x ** k * Math.exp(-x), s: ['n', 1, 8, 1, 3], tex: '\\lim_{x\\to +\\infty}x^{n}\\,\\mathrm{e}^{-x}=0',
      lab: () => [], dit: k => `La puissance l’emporte jusqu’à $x=${k}$, où la courbe est au plus haut. Ensuite l’exponentielle gagne, quel que soit $n$.` },
  };
  const n = (v, d = 1) => v.toFixed(d).replace('.', ',');
  function monte(el, id, K) {
    const G = F[id], u = 'f' + el.id; let v = G.s[4];
    el.innerHTML = `<div class="fig"><div class="m" style="font-size:21px">${K(G.tex)}</div><svg role="img" aria-label="${G.nom}"></svg><label for="${u}"><span>${G.s[0]}</span><input type="range" id="${u}" min="${G.s[1]}" max="${G.s[2]}" step="${G.s[3]}" value="${v}"><output></output></label><p class="lu mu" aria-live="polite"></p></div>`;
    const svg = el.querySelector('svg'), inp = el.querySelector('input');
    function draw() {
      const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
      const f = x => G.f(x, v), [x0, x1] = G.x, mx = G.y ? 0 : f(v), [y0, y1] = G.y || [-.09 * mx, 1.12 * mx];
      const L = 54, X = x => L + (x - x0) / (x1 - x0) * (W - L - 14), Y = y => H - 26 - (y - y0) / (y1 - y0) * (H - 40), N = 900, cl = y => Math.max(-20, Math.min(H + 20, y));
      const P = Array.from({ length: N + 1 }, (_, i) => { const x = x0 + (x1 - x0) * (i + .5) / (N + 1); return [x, f(x)]; });
      const path = l => l.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + cl(Y(p[1])).toFixed(1)).join('');
      let o = '', zone = [];
      if (G.band) {
        const [a, b] = G.band(v), ok = p => p[1] > a && p[1] < b;
        if (G.as) { const r = P.filter(ok); zone = [[r[0][0], r[r.length - 1][0]]]; } else { let i = N; while (i && ok(P[i])) i--; zone = [[P[i][0], x1]]; }
        const t = Math.max(0, cl(Y(b))), h = Y(a) - t;
        o += `<rect x="${L}" y="${t}" width="${W - L - 14}" height="${h}" fill="#7cc4e0" opacity=".17"/>`;
        for (const z of zone[0]) if (z < x1) o += `<line x1="${X(z)}" x2="${X(z)}" y1="${cl(Y(f(z)))}" y2="${Y(0)}" stroke="#f9eee8" stroke-dasharray="3 5" opacity=".6"/>`;
      }
      if (G.as) o += `<line x1="${X(G.as)}" x2="${X(G.as)}" y1="0" y2="${H - 26}" stroke="#f9eee8" stroke-dasharray="7 6" opacity=".55"/><text x="${X(G.as)}" y="${Y(0) + 21}" text-anchor="middle">a</text>`;
      o += `<path d="M${L} ${Y(0)}H${W - 6}M${L} ${H - 20}V6" stroke="#f9eee8" opacity=".55" fill="none"/>`;
      const seg = G.as ? [P.filter(p => p[0] < G.as), P.filter(p => p[0] > G.as)] : [P];
      for (const s of seg) o += `<path d="${path(s)}" fill="none" stroke="#7cc4e0" stroke-width="2.5"/>`;
      if (G.band) for (const s of seg) { const q = s.filter(p => p[0] >= zone[0][0] && p[0] <= zone[0][1]); if (q.length > 1) o += `<path d="${path(q)}" fill="none" stroke="#ff7d5c" stroke-width="4"/>`; }
      if (G.band) { o += `<path d="M${X(zone[0][0])} ${Y(0)}H${X(zone[0][1])}" stroke="#ff7d5c" stroke-width="5"/>`; if (!G.as) o += `<text x="${X(zone[0][0])}" y="${Y(0) + 21}" text-anchor="middle">x₀</text>`; }
      else o += `<path d="M${X(v)} ${Y(f(v))}V${Y(0)}" stroke="#f9eee8" stroke-dasharray="3 5" opacity=".7"/><circle cx="${X(v)}" cy="${Y(f(v))}" r="6" fill="#ff7d5c"/><text x="${X(v)}" y="${Y(0) + 21}" text-anchor="middle">n = ${v}</text>`;
      const lab = G.lab(v), serre = id === 'ell' && Y(2 - v) - Y(2) < 17;
      for (const [y, t] of lab) { if (serre && t === 'ℓ') continue; o += `<text x="${L - 8}" y="${Y(y) + 5 + (serre ? (y > 2 ? -5 : 6) : 0)}" text-anchor="end">${t}</text>`; }
      svg.innerHTML = o; el.querySelector('output').textContent = n(v, id === 'exp' ? 0 : id === 'ell' ? 2 : 1); el.querySelector('.lu').textContent = G.dit(v, zone);
    }
    inp.oninput = () => { v = +inp.value; draw(); };
    el._ro?.disconnect(); el._ro = new ResizeObserver(draw); el._ro.observe(svg); draw();
  }

  // z(t) = e^{it} + a e^{i((1-pn)t+f)} + b e^{i((1+qn)t-0,6f)} ; la question k dessine la k-ième tranche de la famille
  function rosace(cv, graine, etats) {
    let h = 7; for (const c of graine) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const R = () => (h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296; R(); R();
    const N = 5 + Math.floor(R() * 9), p = R() < .75 || N > 8 ? 1 : 2, q = R() < .75 ? 1 : 2, a0 = .25 + .75 * R(), a1 = .25 + .8 * R(), b0 = .05 + .25 * R(), b1 = .3 + .4 * R(), tw = 1.4 + 1.8 * R();
    const W = cv.width = cv.height = Math.min(1100, Math.round((cv.clientWidth || 300) * Math.min(2, devicePixelRatio || 1))), g = cv.getContext('2d'), r = W * .48 / (1 + Math.max(a0, a1) + Math.max(b0, b1));
    const C = [[179, 34, 63], [255, 106, 77], [255, 217, 194], [63, 143, 176]];
    g.clearRect(0, 0, W, W); g.globalCompositeOperation = 'lighter'; g.lineWidth = W / 700;
    for (let k = 0; k < 10; k++) for (let j = 0; j < 5; j++) {
      const s = (k + (j + .5) / 5) / 10, on = etats[k] === 1; if (!on && j !== 2) continue;
      const u = s * 2.999, i = Math.floor(u), c = C[i].map((v, d) => Math.round(v + (C[i + 1][d] - v) * (u - i))), a = a0 + (a1 - a0) * s, b = b0 + (b1 - b0) * s, f = tw * s;
      g.strokeStyle = `rgba(${c},${on ? .62 : .13})`; g.beginPath();
      for (let m = 0; m <= 900; m++) { const t = m / 900 * 2 * Math.PI, A = (1 - p * N) * t + f, B = (1 + q * N) * t - .6 * f; g.lineTo(W / 2 + r * (Math.cos(t) + a * Math.cos(A) + b * Math.cos(B)), W / 2 - r * (Math.sin(t) + a * Math.sin(A) + b * Math.sin(B))); }
      g.stroke();
    }
  }
  return { F, monte, rosace };
})();
