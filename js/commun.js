// Briques du site : figures à saisir et séances de calcul. calcul.js est le moteur, figures.js définit les figures.
const Site = (() => {
  const $ = i => document.getElementById(i), TH = Calcul.themes, ordre = ['dev', 'fac', 'frac', 'equ', 'ine', 'lim', 'lnexp', 'der', 'prim'];
  const K = (t, d = true) => window.katex ? katex.renderToString(d ? '\\displaystyle ' + t : t, { throwOnError: false }) : t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const M = s => s.replace(/\$([^$]+)\$/g, (m, t) => K(t, false));
  // Phrases mêlées de formules : le texte sort de KaTeX et se coupe normalement
  const phrase = t => { const L = []; let i = 0, a = 0, p = 0; while (i < t.length) { if (!p && t.startsWith('\\text{', i)) { let j = i + 6, q = 1; do { if (t[j] === '{') q++; if (t[j] === '}') q--; j++; } while (q); if (i > a) L.push([0, t.slice(a, i)]); L.push([1, t.slice(i + 6, j - 1)]); i = a = j; continue; } if (t[i] === '\\') i++; else if (t[i] === '{') p++; else if (t[i] === '}') p--; i++; } if (a < t.length) L.push([0, t.slice(a)]); if (!L.some(([x, y]) => x && y.length > 9)) return `<div class="m">${K(t)}</div>`; try { return `<p class="ph">${L.map(([x, y]) => x ? y.replace(/&/g, '&amp;').replace(/</g, '&lt;') : katex.renderToString('\\displaystyle ' + y, { throwOnError: true, strict: false })).join('')}</p>`; } catch { return `<div class="m">${K(t)}</div>`; } };
  const n = (v, d = 1) => v.toFixed(d).replace('.', ',');
  const tire = () => String(1000 + Math.floor(Math.random() * 9000));
  const cons = c => c.replace(/ln\((\d)\)/, (m, d) => K('\\ln(' + d + ')', false)).replace(/a√(\d)/, (m, d) => K('a\\sqrt{' + d + '}', false));
  const exemple = t => K(TH[t].ext ? TH[t].ext : TH[t].exl ? Calcul.limq(...TH[t].exl) : Calcul.rel(TH[t].ex));

  /* Figure : on tire la poignée dans le dessin, ou on se sert du curseur */
  function figure(el, id, o = {}) {
    const G = Figures.F[id], u = 'r-' + el.id; let v = o.v ?? G.s[4], geo;
    el.classList.add('fig');
    el.innerHTML = `${o.nu ? '' : `<div class="m tex">${K(G.tex)}</div>`}<svg role="img" aria-label="${G.nom}"></svg>${o.fixe ? '' : `<label for="${u}"><i>${G.s[0]}</i><input type="range" id="${u}" min="${G.s[1]}" max="${G.s[2]}" step="${G.s[3]}" value="${v}"><output></output></label>`}${o.nu ? '' : '<p class="dit" aria-live="polite"></p>'}`;
    const svg = el.querySelector('svg'), inp = el.querySelector('input'), ell = id === 'ell';
    function draw() {
      const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
      const f = x => G.f(x, v), [x0, x1] = G.x, mx = G.y ? 0 : f(v), [y0, y1] = G.y || [-.09 * mx, 1.12 * mx];
      const g = o.bord ? 0 : 56, dr = o.bord ? 0 : 12, X = x => g + (x - x0) / (x1 - x0) * (W - g - dr), Y = y => H - 28 - (y - y0) / (y1 - y0) * (H - 40), N = 900, cl = y => Math.max(-20, Math.min(H + 20, y));
      geo = { X, Y, H, y0, y1, x0, x1, g, W, dr, f };
      const P = Array.from({ length: N + 1 }, (_, i) => { const x = x0 + (x1 - x0) * (i + .5) / (N + 1); return [x, f(x)]; });
      const path = l => l.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + cl(Y(p[1])).toFixed(1)).join('');
      let s = '', z = null; const lx = o.bord ? W - 16 : g - 9, an = 'end';
      if (G.band) {
        const [a, b] = G.band(v), ok = p => p[1] > a && p[1] < b;
        if (G.as) { const r = P.filter(ok); z = [r[0][0], r[r.length - 1][0]]; } else { let i = N; while (i && ok(P[i])) i--; z = [P[i][0], x1]; }
        const t = Math.max(0, cl(Y(b)));
        s += `<rect class="bd" x="${g}" y="${t}" width="${W - g - dr}" height="${Y(a) - t}"/>`;
        for (const c of z) if (c < x1) s += `<path class="ti" d="M${X(c)} ${cl(Y(f(c)))}V${Y(0)}"/>`;
        for (const y of ell ? [a, b] : [a]) s += `<path class="ed" d="M${g} ${Y(y)}H${W - dr}"/>`;
      }
      if (ell) s += `<path class="ti" d="M${g} ${Y(2)}H${W - dr}"/>`;
      if (G.as) s += `<path class="ti" d="M${X(G.as)} 0V${H - 28}"/><text x="${X(G.as)}" y="${Y(0) + 21}" text-anchor="middle">${Formules.svg('a')}</text>`;
      s += `<path class="ax" d="M${g} ${Y(0)}H${W}${o.bord ? '' : `M${g} ${H - 20}V4`}"/>`;
      const seg = G.as ? [P.filter(p => p[0] < G.as), P.filter(p => p[0] > G.as)] : [P];
      for (const q of seg) s += `<path class="cb" d="${path(q)}"/>`;
      if (z) {
        for (const q of seg) { const r = q.filter(p => p[0] >= z[0] && p[0] <= z[1]); if (r.length > 1) s += `<path class="in" d="${path(r)}"/>`; }
        s += `<path class="in" d="M${X(z[0])} ${Y(0)}H${X(z[1])}"/>`; if (!G.as) s += `<text class="x0" x="${X(z[0])}" y="${Y(0) + 22}" text-anchor="middle">${Formules.svg('x_0')}</text>`;
      } else s += `<path class="ti" d="M${X(v)} ${Y(f(v))}V${Y(0)}"/><circle class="pt" cx="${X(v)}" cy="${Y(f(v))}" r="8"/><text x="${X(v)}" y="${Y(0) + 21}" text-anchor="middle">${Formules.svg('n = ' + v)}</text>`;
      const serre = ell && Y(2 - v) - Y(2) < 19;
      for (const [y, t] of G.lab(v)) { if (serre && t === 'ℓ') continue; const k = o.bord ? (t.includes('−') ? 21 : -8) : 5 + (serre ? (y > 2 ? -5 : 7) : 0); s += `<text x="${lx}" y="${Y(y) + k}" text-anchor="${an}">${Formules.svg(t)}</text>`; }
      if (z && !o.fixe) { const y = Y(ell ? 2 + v : v), x = g + (W - g - dr) * (o.poi ?? .5); s += `<g class="h"><path d="M${g} ${y}H${W - dr}" stroke="transparent" stroke-width="34"/><circle class="ph" cx="${x}" cy="${y}" r="13"/><path class="fl" d="M${x - 4} ${y - 2}l4 -4l4 4M${x - 4} ${y + 2}l4 4l4 -4"/></g>`; }
      svg.innerHTML = s;
      if (inp) { inp.value = v; Formules.note(el.querySelector('output'), n(v, id === 'exp' ? 0 : ell ? 2 : 1)); }
      const d = el.querySelector('.dit'); if (d) Formules.ecrit(d, G.dit(v, [z]));
      o.on && o.on(v, z, geo);
    }
    const met = w => { const p = G.s[3]; v = Math.max(G.s[1], Math.min(G.s[2], Math.round(w / p) * p)); draw(); };
    if (inp) {
      inp.oninput = () => met(+inp.value);
      let t = false; svg.onpointerdown = e => { if (e.target.closest('.h')) { t = true; svg.setPointerCapture(e.pointerId); e.preventDefault(); } };
      svg.onpointermove = e => { if (!t) return; const y = e.clientY - svg.getBoundingClientRect().top, r = geo.y0 + (geo.H - 28 - y) / (geo.H - 40) * (geo.y1 - geo.y0); met(ell ? r - 2 : r); };
      svg.onpointerup = svg.onpointercancel = () => t = false;
    }
    el._ro?.disconnect(); el._ro = new ResizeObserver(draw); el._ro.observe(svg); draw();
    return { met };
  }

  /* Séance de calcul : dix calculs, un numéro de planche redonne toujours les mêmes */
  const S = { th: 'dev', ni: 0, num: '2026', i: 0, res: {}, vu: {}, L: [] };
  const neuf = o => { Object.assign(S, { i: 0, res: {}, vu: {} }, o); S.L = Calcul.planche(S.th, S.ni, S.num); };
  const score = () => Object.values(S.res).filter(x => x === 1).length;
  const juge = (i, txt) => { const c = Calcul.check(S.L[i], txt); if (c.ok && S.res[i] === undefined) S.res[i] = 1; if (c.ok) S.vu[i] = 1; if (c.ok === false && !c.presque && S.res[i] === undefined) S.res[i] = 0; return c; };
  const corrige = e => `<div class="cor">${e.et.map(phrase).join('')}<div class="m fin">${K(e.ta)}</div></div>`;
  const AIDE = { prim: 'Une primitive suffit, à une constante près. Écris x^3/3, e^(2x), ln(x)…', val: 'Donne la valeur exacte : 3/4, 2ln(3), e^2-1…', set: 'Sépare les solutions par un point-virgule. S’il n’y en a pas, écris « aucune ».', expr: 'Écris x^2 pour x², e^(2x) pour l’exponentielle, 3/4 pour une fraction.', lim: 'Réponds par +∞, −∞ ou un nombre.', int: 'Écris par exemple ]−∞;2] U [3;+∞[.' };
  const TOUCHES = { val: ['/', '(', ')', 'e', 'e^(', 'ln(', '√(', '-'], set: ['ln(', 'e^(', '/', '(', ')', ';', '-'], expr: ['x', '^', '/', '(', ')', 'e^(', 'ln(', '√(', '-'], lim: ['+∞', '-∞', '0', '/', 'e^(', ')', '-'], int: [']-∞;', ';+∞[', '[', ']', ';', 'U', '/', 'ln(', ')'] };
  const nomNiv = i => i ? 'Niveau ' + i : 'Échauffement';
  function choix(maj) { // listes de thèmes et de niveaux, numéro de planche
    $('cni').innerHTML = TH[S.th].niv.map((x, i) => `<button data-n="${i}" aria-pressed="${i === S.ni}"><b>${nomNiv(i)}</b> <span>${x}</span></button>`).join('');
    $('num').value = S.num;
    $('cni').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { neuf({ ni: +b.dataset.n }); maj(); } };
    $('num').onchange = () => { neuf({ num: $('num').value.replace(/\D/g, '') || tire() }); maj(); };
    $('nouv').onclick = () => { neuf({ num: tire() }); maj(); };
  }
  function insere(inp, t) { inp.setRangeText(t, inp.selectionStart, inp.selectionEnd, 'end'); inp.focus(); inp.dispatchEvent(new Event('input')); }
  const apercu = (inp, out, e) => { try { out.innerHTML = inp.value.trim() && e.k === 'expr' ? K(Calcul.T(inp.value)) : ''; } catch { out.textContent = ''; } };
  function seance(Z, apres) { // un calcul à la fois
    const va = (i, foc) => { S.i = i; dess(foc); };
    function dess(foc, msg) {
      const e = S.L[S.i], fait = S.vu[S.i], fini = Object.keys(S.res).length === 10;
      Z.innerHTML = `<div class="pts" role="group" aria-label="Les dix calculs">${S.L.map((_, i) => `<button data-i="${i}" class="${S.res[i] === 1 ? 'j' : S.res[i] === 0 ? 'f' : ''}" ${i === S.i ? 'aria-current="true"' : ''} aria-label="Calcul ${i + 1}${S.res[i] === 1 ? ', réussi' : S.res[i] === 0 ? ', à revoir' : ''}">${i + 1}</button>`).join('')}</div>
      <p class="cons">${cons(e.c)}</p><div class="enonce m">${K(e.tq)}</div>
      ${fait ? corrige(e) : `<form class="rep" id="frep"><label class="sr" for="rep">Ta réponse</label><input id="rep" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ta réponse"><button class="p">Vérifier</button></form><div class="tou">${(e.f === 'val' ? TOUCHES.val : TOUCHES[e.k]).map(t => `<button type="button" data-k="${t}">${t}</button>`).join('')}</div><p class="aide">${(AIDE[e.f] || AIDE[e.k])}</p><div class="ap m" id="ap"></div>`}
      <p class="msg" id="msg" role="status"></p><div class="sui">${fait ? '' : '<button id="bvoir">Voir le corrigé</button>'}${S.i < 9 ? `<button id="bsuiv" class="${fait ? 'p' : ''}">Calcul suivant</button>` : ''}${fini ? '<button id="bre">Dix nouveaux calculs</button>' : ''}</div>`;
      if (msg) { $('msg').textContent = msg[0]; $('msg').className = 'msg ' + msg[1]; }
      Z.querySelectorAll('[data-i]').forEach(b => b.onclick = () => va(+b.dataset.i, true));
      if (!fait) {
        const inp = $('rep'); inp.oninput = () => apercu(inp, $('ap'), e);
        Z.querySelectorAll('[data-k]').forEach(b => b.onclick = () => insere(inp, b.dataset.k));
        $('frep').onsubmit = x => { x.preventDefault(); const t = inp.value, c = juge(S.i, t); dess(false, c.ok ? ['Juste !', 'ok'] : [c.msg, 'ko']); if (!c.ok) { $('rep').value = t; $('rep').focus({ preventScroll: true }); } else ($('bsuiv') || $('bre'))?.focus({ preventScroll: true }); };
        $('bvoir').onclick = () => { S.vu[S.i] = 1; S.res[S.i] ??= 0; dess(); };
        if (foc) inp.focus({ preventScroll: true });
      }
      if ($('bsuiv')) $('bsuiv').onclick = () => va(S.i + 1, true);
      if ($('bre')) $('bre').onclick = () => $('nouv').click();
      apres(score());
    }
    dess();
  }
  neuf({});
  return { $, K, M, n, TH, ordre, S, exemple, figure, neuf, choix, seance, nomNiv };
})();
