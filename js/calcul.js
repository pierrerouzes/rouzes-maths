// Moteur du générateur : lecture des expressions, écriture en TeX, tirage des exercices, vérification des réponses.
const Calcul = (() => {
  /* ---------- Lecture d'une expression ---------- */
  function parse(txt, libre) { // libre : écriture des corrigés, avec @ (signe ×) et {…} (parenthèses gardées)
    if (!libre && /[@{}]/.test(txt)) throw new Error('syntaxe');
    let s = txt.replace(/\s+/g, '').replace(/,/g, '.').replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, ':')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt').replace(/exp\(/gi, 'e^(').replace(/X/g, 'x').replace(/Ln|LN/g, 'ln');
    let i = 0;
    const fail = () => { throw new Error('syntaxe'); };
    function expr() {
      let a;
      if (s[i] === '-') { i++; a = { t: 'neg', a: term() }; } else { if (s[i] === '+') i++; a = term(); }
      while (s[i] === '+' || s[i] === '-') { const t = s[i++]; a = { t, a, b: term() }; }
      return a;
    }
    function term() {
      let a = power();
      while (i < s.length) {
        if (s[i] === '@') { i++; a = { t: '*', a, b: signed(), m: 1 }; }
        else if (s[i] === '*' || s[i] === '/' || s[i] === ':') { const t = s[i++]; a = { t, a, b: signed() }; }
        else if (/[0-9xe({lsc]/.test(s[i])) a = { t: '*', a, b: power() };
        else break;
      }
      return a;
    }
    function signed() { if (s[i] === '-') { i++; return { t: 'neg', a: power() }; } return power(); }
    function power() {
      const a = base();
      if (s[i] === '^') { i++; return { t: '^', a, b: s[i] === '-' ? (i++, { t: 'neg', a: base() }) : base() }; }
      return a;
    }
    function base() {
      const m = /^\d+(\.\d+)?/.exec(s.slice(i));
      if (m) { i += m[0].length; return { t: 'n', v: +m[0] }; }
      if (s[i] === 'x') { i++; return { t: 'x' }; }
      if (s[i] === 'e') { i++; return { t: 'e' }; }
      if (s[i] === '{') { i++; const a = expr(); if (s[i] !== '}') fail(); i++; return { t: 'par', a }; }
      if (s[i] === '(') { i++; const a = expr(); if (s[i] !== ')') fail(); i++; return a; }
      for (const f of ['ln', 'sqrt', 'sin', 'cos']) if (s.startsWith(f, i)) { i += f.length; return { t: f, a: base() }; }
      fail();
    }
    if (!s) fail();
    const r = expr();
    if (i < s.length) fail();
    return r;
  }
  function ev(n, x) {
    switch (n.t) {
      case 'n': return n.v; case 'x': return x; case 'e': return Math.E;
      case 'par': return ev(n.a, x); case 'neg': return -ev(n.a, x); case 'ln': return Math.log(ev(n.a, x)); case 'sqrt': return Math.sqrt(ev(n.a, x)); case 'sin': return Math.sin(ev(n.a, x)); case 'cos': return Math.cos(ev(n.a, x));
      case '+': return ev(n.a, x) + ev(n.b, x); case '-': return ev(n.a, x) - ev(n.b, x);
      case '*': return ev(n.a, x) * ev(n.b, x); case '/': case ':': return ev(n.a, x) / ev(n.b, x);
      case '^': return Math.pow(ev(n.a, x), ev(n.b, x));
    }
  }
  const has = (n, t) => !!n && typeof n === 'object' && (n.t === t || has(n.a, t) || has(n.b, t));
  const sum = n => n.t === '+' || n.t === '-' || n.t === 'neg';

  /* ---------- Écriture en TeX ---------- */
  const hf = n => !!n && typeof n === 'object' && (n.t === '/' || (n.t !== '^' && (hf(n.a) || hf(n.b)))); // fraction à l'intérieur : il faut un peu d'air
  function tx(n) {
    const par = a => has(a, 'par') ? `\\left[${tx(a)}\\right]` : `\\left(${tx(a)}\\right)`;
    switch (n.t) {
      case 'n': return String(n.v).replace('.', '{,}'); case 'x': return 'x'; case 'e': return '\\mathrm{e}'; case 'par': return par(n.a);
      case 'neg': return '-' + (sum(n.a) ? par(n.a) : tx(n.a));
      case 'ln': return n.a.t === 'n' || n.a.t === 'x' ? `\\ln(${tx(n.a)})` : `\\ln${par(n.a)}`;
      case 'sqrt': return `\\sqrt{${tx(n.a)}}`; case 'sin': case 'cos': return n.a.t === 'x' ? `\\${n.t}(x)` : `\\${n.t}${par(n.a)}`;
      case '+': return tx(n.a) + '+' + (n.b.t === 'neg' ? par(n.b) : tx(n.b));
      case '-': return tx(n.a) + '-' + (sum(n.b) ? par(n.b) : tx(n.b));
      case '*': {
        const a = sum(n.a) ? par(n.a) : tx(n.a), b = sum(n.b) ? par(n.b) : tx(n.b);
        const x = n.m || /^\d/.test(b) || n.b.t === '/' || (n.a.t === '^' && n.a.a.t === 'e' && n.b.t === '^' && n.b.a.t === 'e');
        return a + (x ? '\\times ' : ['ln', 'sin', 'cos'].includes(n.b.t) ? '\\,' : '') + b;
      }
      case '/': return `\\dfrac{${tx(n.a)}${hf(n.a) ? '\\rule[-1.15em]{0pt}{1em}' : ''}}{${tx(n.b)}${hf(n.b) ? '\\rule{0pt}{1.7em}' : ''}}`;
      case ':': return (sum(n.a) ? par(n.a) : tx(n.a)) + '\\div ' + (sum(n.b) ? par(n.b) : tx(n.b));
      case '^': if (n.a.t === 'e') return n.b.t === 'n' && n.b.v === 1 ? tx(n.a) : `\\mathrm{e}^{${tx(n.b).replace(/dfrac/g, 'frac')}}`; return (n.a.t === 'x' || n.a.t === 'e' || n.a.t === 'n' ? tx(n.a) : par(n.a)) + `^{${tx(n.b)}}`;
    }
  }
  const T = s => tx(parse(s, 1));

  /* ---------- Outils ---------- */
  const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
  const sg = n => n < 0 ? '' + n : '+' + n;
  function P(...c) { // coefficients par degrés décroissants
    let s = '';
    c.forEach((k, j) => {
      const d = c.length - 1 - j; if (!k) return;
      const m = Math.abs(k), v = d ? 'x' + (d > 1 ? '^' + d : '') : '';
      s += (k < 0 ? '-' : s ? '+' : '') + (m === 1 && d ? '' : m) + v;
    });
    return s || '0';
  }
  const fr = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; n /= g; d /= g; return d === 1 ? '' + n : (n < 0 ? '-' : '') + Math.abs(n) + '/' + d; };
  function rng(seed) {
    let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  /* ---------- Écriture des corrigés ----------
     et est la liste des lignes du corrigé. Une chaîne est une phrase, avec les formules entre $…$ ; un objet est une suite d'égalités (e)
     ou d'équivalences (i), dont chaque membre s'écrit dans la syntaxe des réponses (@ : signe × affiché, {…} : parenthèses gardées)
     ou en TeX s'il commence par $. Les membres null sont l'énoncé (au début) et la réponse (à la fin). § est la réponse, ¤ le sens de l'inégalité. */
  const E = (...m) => ({ e: [null, ...m, null] }), EG = (...e) => ({ e }), EL = (l, ...e) => ({ l, e }), EU = (l, ...e) => ({ l, e, u: 1 });
  const EQ = (...i) => ({ i: [null, ...i] }), D1 = (...m) => ({ l: "f'(x)", e: [...m, null] }), DEFU = (...L) => ({ t: L.join(',\\quad ') });
  const sP = (...c) => { const s = P(...c); return s[0] === '-' ? s : '+' + s; }, pw = (b, n) => n === 1 ? '' + b : `${b}^${n}`;
  const km = (k, u) => k === 1 ? u : k === -1 ? '-' + u : `${k}@${u}`, kp = (k, u) => (k < 0 ? '' : '+') + km(k, u);
  const rw = (n, d) => { if (d < 0) { n = -n; d = -d; } return d === 1 ? '' + n : `${n < 0 ? '-' : ''}${Math.abs(n)}/${d}`; };
  const fm = (a, b, k) => b === 1 ? `${a * k}/${k}` : k === 1 ? `${a}/${b}` : `(${a}@${k})/(${b}@${k})`;
  const fl = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' }, lnn = n => n === 1 ? '0' : `ln(${n})`;
  const EV = 'Pour tout réel $x$, on a les équivalences suivantes :', SOL = 'L’ensemble des solutions est donc $§$.', FIN = 'Finalement, $§$.';
  const CHG = k => `À la dernière étape, on divise par $${k}$, qui est strictement négatif, donc le sens de l’inégalité change.`;
  const enX = s => T(s).replace(/x/g, 'X');
  function tri(A, B, C, X = 'x') { // discriminant et racines
    const D = B * B - 4 * A * C, s = Math.round(Math.sqrt(Math.max(D, 0))), b = '' + (B ? -B : 0), t = T(P(A, B, C)).replace(/x/g, X);
    const rac = (k, n) => EU(`${X}_${n}`, `(${b}${k < 0 ? '-' : '+'}sqrt(${D}))/(2@(${A}))`, `(${b}${k < 0 ? '-' : '+'}${s})/(${2 * A})`, fr(-B + k * s, 2 * A));
    return [(A + B + C) % 2 ? `Calculons le discriminant du trinôme $${t}$ :` : `On calcule le discriminant du trinôme $${t}$ :`, EU('\\Delta', `(${B})^2-4@(${A})@(${C})`, '' + D)].concat(D < 0 ? [] : ['Comme $\\Delta>0$, ce trinôme possède deux racines réelles :', rac(-1, 1), rac(1, 2)]);
  }
  const ax1 = (a, x, y) => `${a === 1 ? '' : a === -1 ? '-' : a}(x-(${x}))(x-(${y}))`; // forme factorisée avant simplification des signes
  function tab(L, pts, dom) { // tableau de signes : une ligne par expression, pts triés
    const v = pts.map(p => ev(parse(p, 1))), b = [dom === undefined ? -Infinity : ev(parse(dom, 1)), ...v, Infinity];
    const mil = i => b[i] === -Infinity ? b[i + 1] - 1 : b[i + 1] === Infinity ? b[i] + 1 : (b[i] + b[i + 1]) / 2;
    const li = s => { const n = parse(s, 1); let o = T(s) + (hf(n) ? '\\rule[-1.5em]{0pt}{3.4em}' : '') + '&' + (dom === undefined ? '' : '\\|'); for (let i = 0; i < b.length - 1; i++) { o += '&' + (ev(n, mil(i)) > 0 ? '+' : '-') + '&'; if (i < v.length) { const z = ev(n, v[i]); o += Math.abs(z) < 1e-9 ? '0' : Math.abs(z) < 1e6 ? '|' : '\\|'; } } return o; };
    return { t: `{\\def\\arraystretch{1.5}\\begin{array}{|c|${'c'.repeat(2 * b.length - 1)}|}\\hline x${pts.some(p => /\//.test(p)) ? '\\rule[-1.2em]{0pt}{2.9em}' : ''}&${dom === undefined ? '-' + inf : T(dom)}&&${pts.map(p => T(p) + '&&').join('')}+${inf}\\\\\\hline ${L.map(li).join('\\\\\\hline ')}\\\\\\hline\\end{array}}`, tab: [L, pts, dom] };
  }
  const sub = (n, v) => !n || typeof n !== 'object' ? n : n.t === 'x' ? v : { ...n, a: sub(n.a, v), b: sub(n.b, v) }; // remplace x par une valeur
  const enb = (F, A, B) => ({ t: '-', a: sub(parse(F, 1), parse('' + B, 1)), b: sub(parse(F, 1), parse('' + A, 1)) }); // F(B) - F(A)
  const prF = (q, F, A, B, f) => [`${q ? `Une primitive de $x\\longmapsto ${T(q)}$` : 'Une primitive de $f$'} sur $\\mathbb{R}$ est la fonction $F$ définie par $F(x)=${T(F)}$. On calcule :`, EU(`F(${B})`, sub(parse(F, 1), parse('' + B, 1)), '' + f(B)), EU(`F(${A})`, sub(parse(F, 1), parse('' + A, 1)), '' + f(A))];
  const itg = (q, A, B) => `\\int_{${T('' + A)}}^{${T('' + B)}}${sum(parse(q, 1)) ? `\\left(${T(q)}\\right)` : T(q)}\\,\\mathrm{d}x`;
  const lm = (s, at) => limq(s, at), vt = v => v === '+inf' ? '+' + inf : v === '-inf' ? '-' + inf : T(v);
  const LI = (s, at, v) => `$\\displaystyle ${lm(s, at)}=${vt(v)}$`; // « lim s = v » dans une phrase
  const Fs = c => { const n = c.length - 1; return `${pw('x', n)}@(${c[0]}${c.slice(1).map((k, i) => k ? `${k < 0 ? '-' : '+'}${Math.abs(k)}/${pw('x', i + 1)}` : '').join('')})`; }, Gs = c => Fs(c).replace(/^.*?@/, '');
  const RE = '\\mathbb{R}', inf = '\\infty';
  const I = (l, a, b, r) => `\\left${l}${a}\\,;\\,${b}\\right${r}`;
  const SS = a => a.length ? `S=\\left\\{${[...a].sort((u, v) => ev(parse(u)) - ev(parse(v))).map(T).join('\\,;\\,')}\\right\\}` : 'S=\\varnothing';

  /* ---------- Les exercices ----------
     Chaque modèle renvoie q (énoncé), a (réponse) et et (corrigé). */
  const themes = {
    dev: { nom: 'Développer', c: 'Développer et réduire.', ex: '(2x-3)^2-(x+1)(x-4)', niv: ['Distributivité', 'Identités remarquables', 'Expressions composées'],
      g: {
        1: [r => { const k = r.i(2, 7), a = r.i(1, 5), b = r.z(9), m = r.i(2, 6), c = r.i(1, 5), d = r.z(9); if (k * a === m * c) return; return { q: `${k}(${P(a, b)})-${m}(${P(c, d)})`, a: P(k * a - m * c, k * b - m * d), et: [E(`${k}@${co(a, 'x')}+${k}@(${b})-${m}@${co(c, 'x')}-${m}@(${d})`, `${P(k * a, k * b)}${sP(-m * c, -m * d)}`)] }; },
          r => { const a = r.i(1, 5), b = r.z(8), c = r.i(1, 5), d = r.z(8); return { q: `(${P(a, b)})(${P(c, d)})`, a: P(a * c, a * d + b * c, b * d), et: [E(`${co(a, 'x')}@${co(c, 'x')}+${co(a, 'x')}@(${d})${sg(b)}@${co(c, 'x')}${sg(b)}@(${d})`, `${P(a * c, a * d, 0)}${sP(b * c, b * d)}`)] }; }],
        2: [r => { const a = r.i(2, 7), b = r.z(9); return { q: `(${P(a, b)})^2`, a: P(a * a, 2 * a * b, b * b), et: [E(`(${a}x)^2${b < 0 ? '-' : '+'}2@${a}x@${Math.abs(b)}+${Math.abs(b)}^2`)] }; },
          r => { const a = r.i(2, 9), b = r.i(1, 9); return { q: `(${P(a, -b)})(${P(a, b)})`, a: P(a * a, 0, -b * b), et: [E(`(${a}x)^2-${b}^2`)] }; },
          r => { const a = r.i(1, 4), b = r.z(5), c = r.i(1, 4), d = r.z(5), e = r.z(6); return { q: `(${P(a, b)})(${P(c, d, e)})`, a: P(a * c, a * d + b * c, a * e + b * d, b * e), et: [E(`${P(a * c, a * d, a * e, 0)}${sP(b * c, b * d, b * e)}`)] }; }],
        3: [r => { const a = r.i(2, 5), b = r.z(6), c = r.i(1, 4), d = r.z(6), e = r.i(1, 4), f = r.z(6); return { q: `(${P(a, b)})^2-(${P(c, d)})(${P(e, f)})`, a: P(a * a - c * e, 2 * a * b - c * f - d * e, b * b - d * f), et: [E(`(${P(a * a, 2 * a * b, b * b)})-(${P(c * e, c * f + d * e, d * f)})`, `${P(a * a, 2 * a * b, b * b)}${sP(-c * e, -c * f - d * e, -d * f)}`)] }; },
          r => { const a = r.i(1, 3), b = r.z(4); return { q: `(${P(a, b)})^3`, a: P(a ** 3, 3 * a * a * b, 3 * a * b * b, b ** 3), et: [E(`(${P(a, b)})(${P(a, b)})^2`, `(${P(a, b)})(${P(a * a, 2 * a * b, b * b)})`, `${P(a ** 3, 2 * a * a * b, a * b * b, 0)}${sP(a * a * b, 2 * a * b * b, b ** 3)}`)] }; },
          r => { const a = r.z(6), b = r.z(6), s = a + b; return { q: `(e^x${sg(a)})(e^x${sg(b)})`, a: `e^(2x)${s ? (s < 0 ? '-' : '+') + (Math.abs(s) === 1 ? '' : Math.abs(s)) + 'e^x' : ''}${sg(a * b)}`, et: [E(`e^x@e^x${cp(b, 'e^x')}${cp(a, 'e^x')}${sg(a * b)}`, `e^(2x)${cp(b, 'e^x')}${cp(a, 'e^x')}${sg(a * b)}`)] }; }],
      }, k: 'expr', f: 'dev' },
    fac: { nom: 'Factoriser', c: 'Factoriser au maximum.', ex: '(2x+1)^2-9', niv: ['Facteur commun, identités', 'Facteur commun caché', 'Trinômes, exponentielle'],
      g: {
        1: [r => { const g = r.i(2, 7), p = r.i(1, 5), q = r.z(7); if (gcd(p, q) > 1) return; return { q: P(g * p, g * q, 0), a: `${g}x(${P(p, q)})`, et: [E(`${g}x@${P(p, 0)}${q < 0 ? '-' : '+'}${g}x@${Math.abs(q)}`)] }; },
          r => { const a = r.i(1, 8), b = r.i(1, 9); if (gcd(a, b) > 1) return; return { q: P(a * a, 0, -b * b), a: `(${P(a, -b)})(${P(a, b)})`, et: [E(`${a > 1 ? `(${a}x)^2` : 'x^2'}-${b}^2`)] }; },
          r => { const a = r.i(1, 6), b = r.z(7); if (gcd(a, b) > 1) return; return { q: P(a * a, 2 * a * b, b * b), a: `(${P(a, b)})^2`, et: [E(`${a > 1 ? `(${a}x)^2` : 'x^2'}${b < 0 ? '-' : '+'}2@${P(a, 0)}@${Math.abs(b)}+${Math.abs(b)}^2`)] }; }],
        2: [r => { const a = r.i(1, 5), b = r.z(7), c = r.i(1, 5), d = r.z(7), e = r.i(1, 5), f = r.z(7), m = r.b(); const u = m ? c + e : c - e, v = m ? d + f : d - f; if (!u || !v || gcd(u, v) > 1 || gcd(a, b) > 1) return; return { q: `(${P(a, b)})(${P(c, d)})${m ? '+' : '-'}(${P(a, b)})(${P(e, f)})`, a: `(${P(a, b)})(${P(u, v)})`, et: [E(`(${P(a, b)})({${P(c, d)}}${m ? '+' : '-'}{${P(e, f)}})`, `(${P(a, b)})(${P(c, d)}${m ? sP(e, f) : sP(-e, -f)})`)] }; },
          r => { const a = r.i(1, 5), b = r.z(8), c = r.i(2, 9); if (Math.abs(b) === c || gcd(a, b - c) > 1 || gcd(a, b + c) > 1) return; return { q: `(${P(a, b)})^2-${c * c}`, a: `(${P(a, b - c)})(${P(a, b + c)})`, et: [E(`(${P(a, b)})^2-${c}^2`, `(${P(a, b)}-${c})(${P(a, b)}+${c})`)] }; }],
        3: [r => { const a = r.p([1, 1, 2, 3, -1, -2]), x = r.z(6), y = r.z(6); if (x >= y || x + y === 0) return; const D = (a * (x - y)) ** 2; return { q: P(a, -a * (x + y), a * x * y), a: `${a === 1 ? '' : a === -1 ? '-' : a}(${P(1, -x)})(${P(1, -y)})`, et: [...tri(a, -a * (x + y), a * x * y), 'On en déduit la forme factorisée, pour tout réel $x$ :', E(ax1(a, x, y))] }; },
          r => { const a = r.i(1, 5), b = r.z(7), c = r.i(1, 5), d = r.z(7); if (!(b + d) || gcd(a + c, b + d) > 1) return; return { q: `(${P(a, b)})e^x+(${P(c, d)})e^x`, a: `(${P(a + c, b + d)})e^x`, et: [E(`({${P(a, b)}}+{${P(c, d)}})e^x`)] }; },
          r => { const b = r.z(8); return { q: `x^2e^x${b < 0 ? '-' : '+'}${Math.abs(b) === 1 ? '' : Math.abs(b)}xe^x`, a: `x(${P(1, b)})e^x`, et: [E(`x*e^x@x${b < 0 ? '-' : '+'}x*e^x@${Math.abs(b)}`, `x*e^x(${P(1, b)})`)] }; },
          r => { const x = r.z(5), y = r.z(5); if (x >= y || x + y === 0) return; return { q: P(1, -x - y, x * y, 0), a: `x(${P(1, -x)})(${P(1, -y)})`, et: [`On commence par mettre $x$ en facteur :`, EG(null, `x(${P(1, -x - y, x * y)})`), ...tri(1, -x - y, x * y), 'Ainsi, pour tout réel $x$,', E(`x(${P(1, -x - y, x * y)})`, 'x' + ax1(1, x, y))] }; }],
      }, k: 'expr', f: 'fac' },
    equ: { nom: 'Équations', c: 'Résoudre dans ℝ.', ex: 'e^(2x)-5e^x+6=0', niv: ['Premier degré', 'Produit nul, second degré', 'Exponentielle, ln, quotients'],
      g: {
        1: [r => { const a = r.i(2, 9), b = r.z(9), c = r.z(8), d = r.z(9); if (a === c || b === d) return; return { q: `${P(a, b)}=${P(c, d)}`, a: [fr(d - b, a - c)], et: [EV, EQ(`${P(a, 0)}${sP(-c, 0)}=${d}${sg(-b)}`, `${P(a - c, 0)}=${d - b}`, null), SOL] }; },
          r => { const a = r.i(2, 6), b = r.z(6), c = r.i(2, 6), d = r.z(6); if (a === c || a * b === c * d) return; return { q: `${a}(${P(1, b)})=${c}(${P(1, d)})`, a: [fr(c * d - a * b, a - c)], et: [EV, EQ(`${P(a, a * b)}=${P(c, c * d)}`, `${P(a, 0)}${sP(-c, 0)}=${c * d}${sg(-a * b)}`, `${P(a - c, 0)}=${c * d - a * b}`, null), SOL] }; },
          r => { const a = r.i(2, 7), b = r.z(8), c = r.z(8); if (b === c) return; return { q: `x/${a}${sg(b)}=${c}`, a: [fr((c - b) * a, 1)], et: [EV, EQ(`x/${a}=${c}${sg(-b)}`, `x/${a}=${c - b}`, `x=${a}@(${c - b})`, null), SOL] }; }],
        2: [r => { const a = r.i(2, 6), b = r.z(7), c = r.i(1, 5), d = r.z(7); if (a * d === b * c) return; return { q: `(${P(a, b)})(${P(c, d)})=0`, a: [fr(-b, a), fr(-d, c)], et: ['Un produit est nul si et seulement si l’un au moins de ses facteurs est nul. Ainsi, pour tout réel $x$,', EQ(`${P(a, b)}=0 ou ${P(c, d)}=0`, `${P(a, 0)}=${-b} ou ${P(c, 0)}=${-d}`, null), SOL] }; },
          r => { const a = r.p([1, 1, 2, 3, -1]), x = r.z(7), y = r.z(7); if (x >= y || x + y === 0) return; return { q: `${P(a, -a * (x + y), a * x * y)}=0`, a: ['' + x, '' + y], et: [...tri(a, -a * (x + y), a * x * y), 'Les solutions de l’équation sont les racines de ce trinôme, donc $§$.'] }; },
          r => { const a = r.i(1, 3), b = r.z(5), c = r.i(1, 7), D = b * b - 4 * a * c; if (D >= 0) return; return { q: `${P(a, b, c)}=0`, a: [], et: [...tri(a, b, c), 'Comme $\\Delta<0$, ce trinôme n’a pas de racine réelle. L’équation n’a donc pas de solution dans $\\mathbb{R}$ : $§$.'] }; },
          r => { const a = r.i(1, 5), b = r.z(8); return { q: `${P(a, 0, 0)}=${P(b, 0)}`, a: ['0', fr(b, a)], et: ['On ne peut pas diviser par $x$, qui est peut-être nul. On regroupe donc tout dans le premier membre, puis on factorise :', EQ(`${P(a, 0, 0)}${sP(-b, 0)}=0`, `x(${P(a, -b)})=0`, `x=0 ou ${P(a, -b)}=0`, null), SOL] }; }],
        3: [r => { const p = r.i(2, 7), q = r.z(7); if (p === q || q === 1 || p + q === 0) return; const s = p + q, L = q > 0 ? [Math.min(p, q), Math.max(p, q)] : [p]; return { q: `e^(2x)${s < 0 ? '+' : '-'}${Math.abs(s) === 1 ? '' : Math.abs(s)}e^x${sg(p * q)}=0`, a: L.map(n => `ln(${n})`), et: [`Posons $X=\\mathrm{e}^{x}$. Comme $\\mathrm{e}^{2x}=\\left(\\mathrm{e}^{x}\\right)^2$, l’équation s’écrit $${enX(P(1, -s, p * q))}=0$.`, ...tri(1, -s, p * q, 'X'), ...(q > 0 ? ['On revient à $x$, avec $X=\\mathrm{e}^{x}$ :', EQ(`e^x=${L[0]} ou e^x=${L[1]}`, null)] : [`Or $\\mathrm{e}^{x}>0$ pour tout réel $x$, donc l’équation $\\mathrm{e}^{x}=${q}$ n’a pas de solution. Il reste :`, EQ(`e^x=${p}`, null)]), SOL] }; },
          r => { const a = r.i(2, 6), b = r.z(8), c = r.i(1, 9); if (b === c) return; return { q: `ln(${P(a, b)})=ln(${c})`, a: [fr(c - b, a)], et: [`L’équation n’a de sens que si $${T(P(a, b))}>0$, c’est-à-dire $x>${T(fr(-b, a))}$. Pour un tel réel $x$, on a :`, EQ(`${P(a, b)}=${c}`, `${P(a, 0)}=${c}${sg(-b)}`, `${P(a, 0)}=${c - b}`, null), `Pour cette valeur de $x$, on a bien $${T(P(a, b))}=${c}>0$. Ainsi, $§$.`] }; },
          r => { const a = r.i(2, 6), b = r.z(8); return { q: `e^(${P(a, b)})=1`, a: [fr(-b, a)], et: ['On sait que $1=\\mathrm{e}^{0}$ et que deux exponentielles sont égales si et seulement si leurs exposants sont égaux. Pour tout réel $x$, on a donc :', EQ(`e^(${P(a, b)})=e^0`, `${P(a, b)}=0`, `${P(a, 0)}=${-b}`, null), SOL] }; },
          r => { const a = r.i(1, 6), b = r.z(7), c = r.z(6), k = r.i(2, 6); if (a === k || a * c + b === 0 || b === -k * c) return; return { q: `(${P(a, b)})/(${P(1, -c)})=${k}`, a: [fr(-k * c - b, a - k)], et: [`L’équation n’a de sens que si $x\\neq ${c}$. Pour tout réel $x\\neq ${c}$, on a :`, EQ(`${P(a, b)}=${k}(${P(1, -c)})`, `${P(a, b)}=${P(k, -k * c)}`, `${P(a, 0)}${sP(-k, 0)}=${-k * c}${sg(-b)}`, `${P(a - k, 0)}=${-k * c - b}`, null), `Cette valeur est bien différente de $${c}$, donc $§$.`] }; }],
      }, k: 'set' },
    ine: { nom: 'Inéquations', c: 'Résoudre dans ℝ.', ex: '(2x-1)/(x+3)>=0', niv: ['Premier degré', 'Second degré', 'Quotients, exponentielle, ln'],
      g: {
        1: [r => { const a = r.z(7), b = r.z(9), c = r.z(7), d = r.z(9), k = a - c, o = r.p(['<', '>', '<=', '>=']); if (!k || b === d) return; const s = T(fr(d - b, k)), less = (o[0] === '<') === (k > 0), eq = o.length > 1; return { q: `${P(a, b)}${o}${P(c, d)}`, o, L: [P(a, b), P(c, d)], s: less ? 'S=' + I(']', '-' + inf, s, eq ? ']' : '[') : 'S=' + I(eq ? '[' : ']', s, '+' + inf, '['), et: [EV, EQ(`${P(a, 0)}${sP(-c, 0)}${o}${d}${sg(-b)}`, `${P(k, 0)}${o}${d - b}`, `x${less ? '<' : '>'}${eq ? '=' : ''}${fr(d - b, k)}`), ...(k < 0 ? [CHG(k)] : []), SOL], t: [[(d - b) / k, less ? -1 : 1]] }; }],
        2: [r => { const a = r.p([1, 1, 2, -1, -2]), x = r.z(6), y = r.z(6), o = r.p(['<', '>', '<=', '>=']); if (x >= y || x + y === 0) return; const out = (o[0] === '>') === (a > 0), eq = o.length > 1; return { q: '', o, L: [P(a, -a * (x + y), a * x * y), '0'], s: 'S=' + (out ? I(']', '-' + inf, x, eq ? ']' : '[') + '\\cup' + I(eq ? '[' : ']', y, '+' + inf, '[') : I(eq ? '[' : ']', x, y, eq ? ']' : '[')), et: [...tri(a, -a * (x + y), a * x * y), `Le trinôme est du signe de $a=${a}$, donc strictement ${a > 0 ? 'positif' : 'négatif'}, à l’extérieur de ses racines, et du signe contraire entre ses racines :`, tab([P(a, -a * (x + y), a * x * y)], ['' + x, '' + y]), SOL], t: [[x, out ? -1 : 1], [y, out ? 1 : -1]] }; }],
        3: [r => { const a = r.i(1, 4), b = r.z(7), c = r.i(1, 3), d = r.z(7), o = r.p(['<=', '>=']); if (a * d === b * c) return; const z = -b / a, w = -d / c, Z = T(fr(-b, a)), W = T(fr(-d, c)), out = o === '>='; const lo = z < w; const s = out ? I(']', '-' + inf, lo ? Z : W, lo ? ']' : '[') + '\\cup' + I(lo ? ']' : '[', lo ? W : Z, '+' + inf, '[') : lo ? I('[', Z, W, '[') : I(']', W, Z, ']'); return { o, L: [`(${P(a, b)})/(${P(c, d)})`, '0'], s: 'S=' + s, et: [`Le quotient n’est défini que si $${T(P(c, d))}\\neq 0$, c’est-à-dire $x\\neq ${W}$. De plus, $${T(P(a, b))}=0$ si et seulement si $x=${Z}$. On dresse le tableau de signes :`, tab([P(a, b), P(c, d), `(${P(a, b)})/(${P(c, d)})`], lo ? [fr(-b, a), fr(-d, c)] : [fr(-d, c), fr(-b, a)]), SOL], t: [[Math.min(z, w), out ? -1 : 1], [Math.max(z, w), out ? 1 : -1]] }; },
          r => { const a = r.z(5), b = r.z(8), o = r.p(['<', '>']); const less = (o === '<') === (a > 0), s = T(fr(-b, a)); return { o, L: [`e^(${P(a, b)})`, '1'], s: 'S=' + (less ? I(']', '-' + inf, s, '[') : I(']', s, '+' + inf, '[')), et: ['On sait que $1=\\mathrm{e}^{0}$ et que la fonction exponentielle est strictement croissante sur $\\mathbb{R}$. Pour tout réel $x$, on a donc :', EQ(`e^(${P(a, b)})${o}e^0`, `${P(a, b)}${o}0`, `${P(a, 0)}${o}${-b}`, `x${less ? '<' : '>'}${fr(-b, a)}`), ...(a < 0 ? [CHG(a)] : []), SOL], t: [[-b / a, less ? -1 : 1]] }; },
          r => { const b = r.z(8), c = r.i(1, 9), o = r.p(['<=', '>=']); return { o, L: [`ln(${P(1, b)})`, `ln(${c})`], s: 'S=' + (o === '<=' ? I(']', -b, c - b, ']') : I('[', c - b, '+' + inf, '[')), et: [`L’inéquation n’a de sens que si $${T(P(1, b))}>0$, c’est-à-dire $x>${-b}$. Comme la fonction $\\ln$ est strictement croissante sur $]0\\,;+\\infty[$, on a, pour un tel réel $x$ :`, EQ(`${P(1, b)}${o}${c}`, `x${o}${c - b}`), o === '<=' ? `Il faut donc avoir à la fois $x>${-b}$ et $x\\leqslant ${c - b}$. Ainsi, $§$.` : `Comme $${c - b}>${-b}$, tous les réels $x\\geqslant ${c - b}$ conviennent. Ainsi, $§$.`], t: [[c - b, o === '<=' ? -1 : 1]] }; }],
      }, k: 'int' },
    num: { nom: 'Fractions, ln, exp', c: 'Calculer.', ex: '3ln(8)-ln(4)', niv: ['Sommes de fractions', 'Calculs enchaînés', 'Propriétés de ln et de exp'],
      g: {
        1: [r => { const a = r.i(1, 9), b = r.i(2, 9), c = r.i(1, 9), d = r.i(2, 9), m = r.b(); if (gcd(a, b) > 1 || gcd(c, d) > 1 || b === d) return; const D = b * d / gcd(b, d), u = a * D / b, v = c * D / d; return { q: `${a}/${b}${m ? '+' : '-'}${c}/${d}`, a: fr(m ? u + v : u - v, D), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [E(`${fm(a, b, D / b)}${m ? '+' : '-'}${fm(c, d, D / d)}`, `${u}/${D}${m ? '+' : '-'}${v}/${D}`, rw(m ? u + v : u - v, D))] }; }],
        2: [r => { const a = r.i(1, 9), b = r.i(2, 7), c = r.i(1, 9), d = r.i(2, 7), e = r.i(1, 9), f = r.i(2, 9); if (gcd(a, b) > 1 || gcd(c, d) > 1 || gcd(e, f) > 1 || b === d || a * d === b * c) return; const n = a * d - b * c, D = b * d; return { q: `(${a}/${b}-${c}/${d}):(${e}/${f})`, a: fr(n * f, D * e), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [E(`(${fm(a, b, d)}-${fm(c, d, b)}):(${e}/${f})`, `(${rw(n, D)}):(${e}/${f})`, `(${rw(n, D)})@(${f}/${e})`, rw(n * f, D * e))] }; },
          r => { const a = r.i(1, 9), b = r.i(2, 7), c = r.i(1, 9), d = r.i(2, 7), e = r.i(1, 9), f = r.i(2, 7); if (gcd(a, b) > 1 || gcd(c, d) > 1 || gcd(e, f) > 1) return; return { q: `${a}/${b}-(${c}/${d})*(${e}/${f})`, a: fr(a * d * f - b * c * e, b * d * f), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [E(`${a}/${b}-(${c}@${e})/(${d}@${f})`, `${a}/${b}-${rw(c * e, d * f)}`, `${fm(a, b, d * f)}-(${c * e}@${b})/(${d * f}@${b})`, rw(a * d * f - b * c * e, b * d * f))] }; }],
        3: [r => { const p = r.p([2, 2, 3, 5]), M = p === 2 ? 5 : 3, m = r.i(2, M), n = r.i(1, M), k = r.i(2, 4), s = r.b() ? 1 : -1, t = k * m + s * n; if (m === n || !t) return; return { q: `${k}ln(${p ** m})${s > 0 ? '+' : '-'}ln(${p ** n})`, a: co(t, `ln(${p})`), f: 'ln', c: `Écrire en fonction de ln(${p}).`, et: [E(`${k}ln(${p}^${m})${s > 0 ? '+' : '-'}ln(${pw(p, n)})`, `${k}@${m}ln(${p})${s > 0 ? '+' : '-'}${co(n, `ln(${p})`)}`, `${k * m}ln(${p})${s > 0 ? '+' : '-'}${co(n, `ln(${p})`)}`)] }; },
          r => { const a = r.i(2, 7), b = r.z(6), c = r.z(5), n = a + b - c; if (!n || n === 1) return; return { q: `(e^${a}*e^(${b}))/e^(${c})`, a: `e^(${n})`, f: 'exp', c: 'Écrire avec une seule exponentielle.', et: [E(`e^(${a}${sg(b)})/e^(${c})`, `e^(${a + b})/e^(${c})`, `e^(${a + b}-(${c}))`)] }; },
          r => { const a = r.p([-4, -3, -2, 2, 3, 4]), b = r.i(2, 4), c = r.z(6), n = a * b + c; if (!n || n === 1) return; return { q: `(e^(${a}))^${b}*e^(${c})`, a: `e^(${n})`, f: 'exp', c: 'Écrire avec une seule exponentielle.', et: [E(`e^(${a}@${b})@e^(${c})`, `e^(${a * b})@e^(${c})`, `e^(${a * b}${sg(c)})`)] }; }],
      }, k: 'expr' },
    der: { nom: 'Dériver', c: 'Calculer la dérivée de f.', ex: '(x^2+1)e^(3x)', niv: ['Fonctions usuelles', 'Produits et composées', 'Quotients, produits, ln'],
      g: {
        1: [r => { const a = r.z(5), b = r.z(6), c = r.z(9), d = r.z(9); return { q: P(a, b, c, d), a: P(3 * a, 2 * b, c), et: ['La fonction $f$ est dérivable sur $\\mathbb{R}$, comme toute fonction polynôme, et on dérive terme à terme. Pour tout réel $x$,', D1(`${km(a, '3x^2')}${kp(b, '2x')}${sg(c)}`)] }; },
          r => { const a = r.i(2, 9), b = r.z(6); return { q: `${P(b, 0, 0)}+${a}/x`, a: `${P(2 * b, 0)}-${a}/x^2`, et: ['La fonction $f$ est dérivable sur $\\left]-\\infty\\,;0\\right[$ et sur $]0\\,;+\\infty[$. Pour tout réel $x\\neq 0$,', D1(`${km(b, '2x')}+${a}@(-1/x^2)`)] }; },
          r => { const a = r.i(1, 5) * 2, b = r.z(8); return { q: `${a}sqrt(x)${b < 0 ? '' : '+'}${P(b, 0)}`, a: `${a / 2}/sqrt(x)${sg(b)}`, et: ['La fonction $f$ est dérivable sur $]0\\,;+\\infty[$. Pour tout réel $x>0$,', D1(`${a}@(1/(2sqrt(x)))${sg(b)}`)] }; }],
        2: [r => { const a = r.z(6), b = r.z(8); return { q: `(${P(a, b)})e^x`, a: a + b ? `(${P(a, a + b)})e^x` : `${P(a, 0)}e^x`, et: [`Pour tout réel $x$, posons $u(x)=${T(P(a, b))}$ et $v(x)=\\mathrm{e}^{x}$. Les fonctions $u$ et $v$ sont dérivables sur $\\mathbb{R}$, avec $u'(x)=${a}$ et $v'(x)=\\mathrm{e}^{x}$. Comme $f=uv$, on a, pour tout réel $x$,`, D1("$u'(x)v(x)+u(x)v'(x)", `${co(a, 'e^x')}+(${P(a, b)})e^x`, `(${a}${sP(a, b)})e^x`)] }; },
          r => { const a = r.z(7), b = r.z(8); return { q: `e^(${P(a, b)})`, a: `${a === 1 ? '' : a === -1 ? '-' : a}e^(${P(a, b)})`, et: [`Pour tout réel $x$, posons $u(x)=${T(P(a, b))}$, de sorte que $f=\\mathrm{e}^{u}$. La fonction $u$ est dérivable sur $\\mathbb{R}$, avec $u'(x)=${a}$. Ainsi, pour tout réel $x$,`, D1("$u'(x)\\,\\mathrm{e}^{u(x)}")] }; },
          r => { const a = r.i(1, 5), b = r.i(1, 9); return { q: `ln(${P(a, 0, b)})`, a: `(${2 * a}x)/(${P(a, 0, b)})`, et: [`Posons $u(x)=${T(P(a, 0, b))}$. La fonction $u$ est dérivable et strictement positive sur $\\mathbb{R}$, avec $u'(x)=${2 * a}x$. Comme $f=\\ln(u)$, on a, pour tout réel $x$,`, D1("$\\dfrac{u'(x)}{u(x)}")] }; },
          r => { const a = r.i(2, 5), b = r.z(6), n = r.i(3, 5); return { q: `(${P(a, b)})^${n}`, a: `${a * n}(${P(a, b)})^${n - 1}`, et: [`Posons $u(x)=${T(P(a, b))}$, de sorte que $f=u^{${n}}$. La fonction $u$ est dérivable sur $\\mathbb{R}$, avec $u'(x)=${a}$. Pour tout réel $x$, on a donc`, D1(`$${n}\\,u'(x)\\,u(x)^{${n - 1}}`, `${n}@${a}(${P(a, b)})^${n - 1}`)] }; }],
        3: [r => { const a = r.i(1, 6), b = r.z(7), c = r.i(1, 5), d = r.i(1, 7), D = a * d - b * c; if (!D) return; return { q: `(${P(a, b)})/(${P(c, d)})`, a: `${D < 0 ? '-' : ''}${Math.abs(D)}/(${P(c, d)})^2`, et: [`Posons $u(x)=${T(P(a, b))}$ et $v(x)=${T(P(c, d))}$, de sorte que $f=\\dfrac{u}{v}$. On a $u'(x)=${a}$ et $v'(x)=${c}$. Pour tout réel $x\\neq ${T(fr(-d, c))}$,`, D1("$\\dfrac{u'(x)v(x)-u(x)v'(x)}{v(x)^2}", `(${co(a, `(${P(c, d)})`)}-${co(c, `(${P(a, b)})`)})/(${P(c, d)})^2`, `(${P(a * c, a * d)}${sP(-a * c, -b * c)})/(${P(c, d)})^2`)] }; },
          r => { const a = r.i(1, 4), b = r.z(6), k = r.p([-3, -2, -1, 2, 3]); return { q: `(${P(a, 0, b)})e^(${P(k, 0)})`, a: `(${P(a * k, 2 * a, b * k)})e^(${P(k, 0)})`, et: [`Posons $u(x)=${T(P(a, 0, b))}$ et $v(x)=${EX(P(k, 0))}$. Ces deux fonctions sont dérivables sur $\\mathbb{R}$, avec $u'(x)=${2 * a}x$ et $v'(x)=${T(co(k, `e^(${P(k, 0)})`))}$. Comme $f=uv$, pour tout réel $x$,`, D1("$u'(x)v(x)+u(x)v'(x)", `${2 * a}x*e^(${P(k, 0)})+(${P(a, 0, b)})@(${co(k, `e^(${P(k, 0)})`)})`, `(${2 * a}x${sP(a * k, 0, b * k)})e^(${P(k, 0)})`)] }; },
          r => { const a = r.i(1, 6), b = r.z(7), s = a + b; return { q: `${P(a, 0)}ln(x)${b < 0 ? '' : '+'}${P(b, 0)}`, a: `${a === 1 ? '' : a}ln(x)${s ? sg(s) : ''}`, et: [`La fonction $f$ est dérivable sur $]0\\,;+\\infty[$. On dérive le produit $${T(P(a, 0))}\\times\\ln(x)$ à l’aide de la formule $(uv)'=u'v+uv'$. Pour tout réel $x>0$,`, D1(`${co(a, 'ln(x)')}+${P(a, 0)}@(1/x)${sg(b)}`, `${co(a, 'ln(x)')}+${a}${sg(b)}`)] }; }],
      }, k: 'expr' },
  };
  /* ---------- Niveau 3 et thème « Limites » ---------- */
  const carre = n => Number.isInteger(Math.sqrt(n));
  const co = (k, u) => (k < 0 ? '-' : '') + (Math.abs(k) === 1 ? '' : Math.abs(k)) + u; // k·u
  const cp = (k, u) => (k < 0 ? '' : '+') + co(k, u);
  // Résout L[0] o L[1] à partir des points critiques triés [texte, annule ?], sur ]dom ; +inf[
  function ineq(L, o, pts, et, dom) {
    const A = parse(L[0]), B = parse(L[1]), v = pts.map(p => ev(parse(p[0]))), d0 = dom === undefined ? -Infinity : ev(parse(dom)), eq = o.length > 1;
    const ok = x => o[0] === '<' ? ev(A, x) < ev(B, x) : ev(A, x) > ev(B, x), b = [d0, ...v, Infinity], nm = [dom === undefined ? '-inf' : dom, ...pts.map(p => p[0]), '+inf'], out = [];
    for (let i = 0; i < b.length - 1; i++) {
      const l = b[i], h = b[i + 1], m = l === -Infinity ? h - 1 : h === Infinity ? l + 1 : (l + h) / 2;
      if (!ok(m)) continue;
      out.push((i && eq && pts[i - 1][1] ? '[' : ']') + nm[i] + ';' + nm[i + 1] + (i < v.length && eq && pts[i][1] ? ']' : '['));
    }
    const t = v.map(x => [x, ok(x + 1e-4) ? 1 : -1]);
    const s = out.map(u => { const [g, h] = u.slice(1, -1).split(';'), f = z => z === '-inf' ? '-' + inf : z === '+inf' ? '+' + inf : T(z); return I(u[0], f(g), f(h), u[u.length - 1]); }).join('\\cup');
    return { L, o, s: 'S=' + (s || '\\varnothing'), et, t };
  }
  const F = c => { const n = c.length - 1, a = c.slice(1).map((k, i) => k ? `${k < 0 ? '-' : '+'}\\dfrac{${Math.abs(k)}}{x${i ? '^{' + (i + 1) + '}' : ''}}` : '').join(''); return (n ? `x${n > 1 ? '^{' + n + '}' : ''}` : '') + (a ? `\\left(${c[0]}${a}\\right)` : `\\times ${c[0]}`); };
  const N3 = {
    dev: ['Cubes, exponentielles', [
      r => { const a = r.i(1, 4), b = r.z(5), c = r.i(1, 4), d = r.z(5), A = a * a, B = 2 * a * b, C = b * b; return { q: `(${P(a, b)})^2(${P(c, d)})`, a: P(A * c, A * d + B * c, B * d + C * c, C * d), et: [E(`(${P(A, B, C)})(${P(c, d)})`, `${P(A * c, B * c, C * c, 0)}${sP(A * d, B * d, C * d)}`)] }; },
      r => { const a = r.i(1, 5), b = r.z(5); return { q: `(${co(a, 'e^x')}${cp(b, 'e^(-x)')})^2`, a: `${co(a * a, 'e^(2x)')}${sg(2 * a * b)}${cp(b * b, 'e^(-2x)')}`, et: [E(`(${co(a, 'e^x')})^2${b < 0 ? '-' : '+'}2@${co(a, 'e^x')}@${co(Math.abs(b), 'e^(-x)')}+(${co(Math.abs(b), 'e^(-x)')})^2`, `${co(a * a, 'e^(2x)')}${sg(2 * a * b)}e^(x-x)${cp(b * b, 'e^(-2x)')}`), 'En effet, $\\mathrm{e}^{x-x}=\\mathrm{e}^{0}=1$.'] }; },
      r => { const a = r.z(5), b = r.z(6); return { q: `(${P(1, a, b)})^2`, a: P(1, 2 * a, a * a + 2 * b, 2 * a * b, b * b), et: [E(`(${P(1, a, b)})(${P(1, a, b)})`, `${P(1, a, b, 0, 0)}${sP(a, a * a, a * b, 0)}${sP(b, a * b, b * b)}`)] }; },
      r => { const a = r.i(1, 3), b = r.z(3), c = r.i(2, 4), d = r.z(5); return { q: `(${P(a, b)})^3-(${P(c, d)})^2`, a: P(a ** 3, 3 * a * a * b - c * c, 3 * a * b * b - 2 * c * d, b ** 3 - d * d), et: ['On développe d’abord le cube :', EG(`(${P(a, b)})^3`, `(${P(a, b)})(${P(a, b)})^2`, `(${P(a, b)})(${P(a * a, 2 * a * b, b * b)})`, P(a ** 3, 3 * a * a * b, 3 * a * b * b, b ** 3)), 'Ainsi,', E(`(${P(a ** 3, 3 * a * a * b, 3 * a * b * b, b ** 3)})-(${P(c * c, 2 * c * d, d * d)})`, `${P(a ** 3, 3 * a * a * b, 3 * a * b * b, b ** 3)}${sP(-c * c, -2 * c * d, -d * d)}`)] }; }]],
    fac: ['Formes composées', [
      r => { const a = r.i(2, 6), b = r.z(8), c = r.i(1, 5), d = r.z(8), u = [a - c, b - d], v = [a + c, b + d]; if (!u[0] || !u[1] || !v[1] || gcd(...u) > 1 || gcd(...v) > 1) return; return { q: `(${P(a, b)})^2-(${P(c, d)})^2`, a: `(${P(...u)})(${P(...v)})`, et: [E(`({${P(a, b)}}-{${P(c, d)}})({${P(a, b)}}+{${P(c, d)}})`, `(${P(a, b)}${sP(-c, -d)})(${P(a, b)}${sP(c, d)})`)] }; },
      r => { const p = r.z(5), q = r.z(5), u = r.z(6); if (p >= q || 2 - p - q === 0) return; return { q: `(${P(2, u)})e^(-x)-(${P(1, 2 - p - q, u + p * q)})e^(-x)`, a: `-(${P(1, -p)})(${P(1, -q)})e^(-x)`, et: ['On met $\\mathrm{e}^{-x}$ en facteur :', EG(null, `({${P(2, u)}}-{${P(1, 2 - p - q, u + p * q)}})e^(-x)`, `(${P(-1, p + q, -p * q)})e^(-x)`), ...tri(-1, p + q, -p * q), 'On en déduit que, pour tout réel $x$,', E(`(${P(-1, p + q, -p * q)})e^(-x)`, `${ax1(-1, p, q)}e^(-x)`)] }; },
      r => { const p = r.i(1, 5), q = r.i(1, 6); if (p >= q) return; return { q: P(1, 0, -p * p - q * q, 0, p * p * q * q), a: `(${P(1, -p)})(${P(1, p)})(${P(1, -q)})(${P(1, q)})`, et: [`Posons $X=x^2$. L’expression s’écrit alors $${enX(P(1, -p * p - q * q, p * p * q * q))}$.`, ...tri(1, -p * p - q * q, p * p * q * q, 'X'), 'Ainsi, pour tout réel $x$,', E(`(x^2-${p * p})(x^2-${q * q})`, `(x^2-${p}^2)(x^2-${q}^2)`)] }; },
      r => { const a = r.i(2, 9), c = r.i(1, 5), d = r.z(8), m = r.b() ? 1 : -1, v = m * a + d; if (!v || gcd(c + 1, v) > 1) return; return { q: `x^2-${a * a}+(${P(1, -m * a)})(${P(c, d)})`, a: `(${P(1, -m * a)})(${P(c + 1, v)})`, et: [E(`(x-${a})(x+${a})+(${P(1, -m * a)})(${P(c, d)})`, `(${P(1, -m * a)})({${P(1, m * a)}}+{${P(c, d)}})`)] }; }]],
    equ: ['Changements de variable', [
      r => { const a = r.z(6), b = r.z(6), x = r.i(-4, 7), m = x + a; if (a >= b || m <= 0) return; const c = m * (x + b); return { q: `ln(${P(1, a)})+ln(${P(1, b)})=ln(${c})`, a: ['' + x], et: [`L’équation n’a de sens que si $${T(P(1, a))}>0$ et $${T(P(1, b))}>0$, c’est-à-dire $x>${-a}$. Pour un tel réel $x$, on a :`, EQ(`ln((${P(1, a)})(${P(1, b)}))=ln(${c})`, `(${P(1, a)})(${P(1, b)})=${c}`, `${P(1, a + b, a * b)}=${c}`, `${P(1, a + b, a * b - c)}=0`), ...tri(1, a + b, a * b - c), `Or $${-a - b - x}\\leqslant ${-a}$, donc cette racine ne convient pas, tandis que $${x}>${-a}$. Ainsi, $§$.`] }; },
      r => { const p = r.i(1, 7), q = r.z(7); if (p === q || !(p + q)) return; const L = q > 0 ? [p, q] : [p]; return { q: `e^x${cp(p * q, 'e^(-x)')}=${p + q}`, a: L.map(n => n === 1 ? '0' : `ln(${n})`), et: ['Comme $\\mathrm{e}^{x}\\neq 0$, on obtient une équation équivalente en multipliant les deux membres par $\\mathrm{e}^{x}$. Pour tout réel $x$,', EQ(`e^(2x)${sg(p * q)}=${co(p + q, 'e^x')}`, `e^(2x)${cp(-p - q, 'e^x')}${sg(p * q)}=0`), `Posons $X=\\mathrm{e}^{x}$ : l’équation devient $${enX(P(1, -p - q, p * q))}=0$.`, ...tri(1, -p - q, p * q, 'X'), ...(q > 0 ? ['On revient à $x$, avec $X=\\mathrm{e}^{x}$ :', EQ(`e^x=${p} ou e^x=${q}`, null)] : [`Or $\\mathrm{e}^{x}>0$ pour tout réel $x$, donc l’équation $\\mathrm{e}^{x}=${q}$ n’a pas de solution. Il reste :`, EQ(`e^x=${p}`, null)]), SOL] }; },
      r => { const p = r.i(1, 5), q = r.z(9); if (p * p === q || p * p + q === 0 || (q > 0 && !carre(q))) return; const L = ['' + -p, '' + p]; if (q > 0) L.push('' + -Math.sqrt(q), '' + Math.sqrt(q)); return { q: `${P(1, 0, -p * p - q, 0, p * p * q)}=0`, a: L, et: [`Posons $X=x^2$. L’équation s’écrit alors $${enX(P(1, -p * p - q, p * p * q))}=0$.`, ...tri(1, -p * p - q, p * p * q, 'X'), ...(q > 0 ? ['On revient à $x$, avec $X=x^2$ :', EQ(`x^2=${p * p} ou x^2=${q}`, null)] : [`Or $x^2\\geqslant 0$ pour tout réel $x$, donc l’équation $x^2=${q}$ n’a pas de solution. Il reste :`, EQ(`x^2=${p * p}`, null)]), SOL] }; },
      r => { const p = r.z(6), q = r.z(6); if (p >= q || !(p + q)) return; return { q: `e^(x^2)=e^(${P(p + q, -p * q)})`, a: ['' + p, '' + q], et: ['Deux exponentielles sont égales si et seulement si leurs exposants sont égaux. Pour tout réel $x$, on a donc :', EQ(`x^2=${P(p + q, -p * q)}`, `${P(1, -p - q, p * q)}=0`), ...tri(1, -p - q, p * q), 'Les solutions de l’équation sont ces deux racines, donc $§$.'] }; },
      r => { const p = r.z(3), q = r.z(3); if (p >= q || !(p + q)) return; const s = p + q; return { q: `(ln(x))^2${cp(-s, 'ln(x)')}${sg(p * q)}=0`, a: [`e^(${p})`, `e^(${q})`], et: [`L’équation n’a de sens que si $x>0$. Pour tout réel $x>0$, posons $X=\\ln(x)$ : l’équation s’écrit $${enX(P(1, -s, p * q))}=0$.`, ...tri(1, -s, p * q, 'X'), 'On revient à $x$, avec $X=\\ln(x)$. Pour tout réel $x>0$,', EQ(`ln(x)=${p} ou ln(x)=${q}`, null), SOL] }; }]],
    ine: ['Tableaux de signes, exp et ln', [
      r => { const p = r.z(6), q = r.z(6), k = r.z(6); if (p >= q || !(p + q) || k === p || k === q) return; const pts = [[p, 1], [q, 1], [k, 0]].sort((u, v) => u[0] - v[0]).map(u => ['' + u[0], u[1]]); return ineq([`(${P(1, -p - q, p * q)})/(${P(1, -k)})`, '0'], r.p(['<', '>', '<=', '>=']), pts, [...tri(1, -p - q, p * q), `Le quotient n’est défini que si $x\\neq ${k}$. On dresse le tableau de signes :`, tab([P(1, -p - q, p * q), P(1, -k), `(${P(1, -p - q, p * q)})/(${P(1, -k)})`], pts.map(u => u[0])), SOL]); },
      r => { const a = r.i(2, 6), b = r.z(8), k = r.z(6), c = r.i(1, 5); if (a === c || !(a * k + b)) return; const z = fr(-b - c * k, a - c), pts = [[z, 1], ['' + k, 0]].sort((u, v) => ev(parse(u[0])) - ev(parse(v[0]))); return ineq([`(${P(a, b)})/(${P(1, -k)})`, '' + c], r.p(['<=', '>=']), pts, [`Le quotient n’est défini que si $x\\neq ${k}$. On ne multiplie pas par $${T(P(1, -k))}$, dont le signe dépend de $x$ : on préfère comparer une différence à $0$. Pour tout réel $x\\neq ${k}$,`, EQ(`(${P(a, b)})/(${P(1, -k)})-${c}¤0`, `(${P(a, b)}-${co(c, `(${P(1, -k)})`)})/(${P(1, -k)})¤0`, `(${P(a - c, b + c * k)})/(${P(1, -k)})¤0`), 'On dresse le tableau de signes :', tab([P(a - c, b + c * k), P(1, -k), `(${P(a - c, b + c * k)})/(${P(1, -k)})`], pts.map(u => u[0])), SOL]); },
      r => { const p = r.i(2, 6), q = r.i(3, 9); if (p >= q) return; return ineq([`e^(2x)-${p + q}e^x+${p * q}`, '0'], r.p(['<', '>', '<=', '>=']), [[`ln(${p})`, 1], [`ln(${q})`, 1]], [`Posons $X=\\mathrm{e}^{x}$. Le premier membre s’écrit alors $${enX(P(1, -p - q, p * q))}$.`, ...tri(1, -p - q, p * q, 'X'), 'Ainsi, pour tout réel $x$,', EG(`e^(2x)-${p + q}e^x+${p * q}`, `(e^x-${p})(e^x-${q})`), `Or la fonction exponentielle est strictement croissante, donc $\\mathrm{e}^{x}-${p}>0$ équivaut à $x>\\ln(${p})$, et $\\mathrm{e}^{x}-${q}>0$ équivaut à $x>\\ln(${q})$. On en déduit le tableau de signes :`, tab([`e^x-${p}`, `e^x-${q}`, `(e^x-${p})(e^x-${q})`], [`ln(${p})`, `ln(${q})`]), SOL]); },
      r => { const a = r.z(6), b = r.z(6), x = r.i(-4, 7), m = x + a; if (a >= b || m <= 0) return; const c = m * (x + b); return ineq([`ln(${P(1, a)})+ln(${P(1, b)})`, `ln(${c})`], r.p(['<=', '>=']), [['' + x, 1]], [`L’inéquation n’a de sens que si $${T(P(1, a))}>0$ et $${T(P(1, b))}>0$, c’est-à-dire $x>${-a}$. Comme la fonction $\\ln$ est strictement croissante sur $]0\\,;+\\infty[$, on a, pour un tel réel $x$ :`, EQ(`ln((${P(1, a)})(${P(1, b)}))¤ln(${c})`, `(${P(1, a)})(${P(1, b)})¤${c}`, `${P(1, a + b, a * b - c)}¤0`), ...tri(1, a + b, a * b - c), `Or $${-a - b - x}\\leqslant ${-a}$, donc seule la racine $${x}$ appartient à $\\left]${-a}\\,;+\\infty\\right[$. Le trinôme est négatif entre ses racines et positif à l’extérieur :`, tab([P(1, a + b, a * b - c)], ['' + x], '' + -a), SOL], '' + -a); }]],
    num: ['Racines, ln et exp mêlés', [
      r => { const b = r.p([2, 3, 5, 7]), a = r.i(2, 6), c = r.i(2, 5), k = r.i(2, 4) * (r.b() ? 1 : -1), t = a + k * c; if (!t || a === c) return; return { q: `sqrt(${a * a * b})${k < 0 ? '-' : '+'}${Math.abs(k)}sqrt(${c * c * b})`, a: co(t, `sqrt(${b})`), f: 'rac', c: `Écrire sous la forme a√${b}.`, et: [E(`sqrt(${a * a}@${b})${k < 0 ? '-' : '+'}${Math.abs(k)}sqrt(${c * c}@${b})`, `${a}sqrt(${b})${k < 0 ? '-' : '+'}${Math.abs(k)}@${c}sqrt(${b})`, `${a}sqrt(${b})${k < 0 ? '-' : '+'}${Math.abs(k) * c}sqrt(${b})`)] }; },
      r => { const p = r.p([2, 2, 3, 5]), M = p === 2 ? 5 : 3, m = r.i(2, M), n = r.i(1, M), k = r.i(2, 4), u = m - 2 * n + 2 * k; if (m === n || !u || m % 2 === 0) return; return { q: `ln(sqrt(${p ** m}))+ln(1/${p ** n})+${k}ln(${p})`, a: u % 2 ? `${u}/2*ln(${p})` : co(u / 2, `ln(${p})`), f: 'ln', c: `Écrire en fonction de ln(${p}).`, et: [E(`1/2*ln(${p}^${m})-ln(${pw(p, n)})+${k}ln(${p})`, `${m}/2*ln(${p})-${co(n, `ln(${p})`)}+${k}ln(${p})`, `(${m}/2-${n}+${k})ln(${p})`)] }; },
      r => { const a = r.i(2, 4), p = r.i(2, 5), q = r.i(2, 9); if (gcd(p, q) > 1) return; return { q: `e^(${a}ln(${p})-ln(${q}))`, a: fr(p ** a, q), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [E(`e^(ln(${p}^${a})-ln(${q}))`, `e^(ln(${p ** a}))/e^(ln(${q}))`, `${p ** a}/${q}`)] }; },
      r => { const a = r.z(5), b = r.i(1, 5); return { q: `ln(e^(${a})*sqrt(e))-ln(1/e^${b})`, a: fr(2 * a + 1 + 2 * b, 2), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [E(`ln(e^(${a}))+ln(sqrt(e))+ln(${pw('e', b)})`, `${a}+1/2+${b}`)] }; }]],
    der: ['Formes de bac', [
      r => { const a = r.i(1, 9), b = r.i(1, 9); if (a === b) return; return { q: `ln((${P(1, a)})/(${P(1, b)}))`, a: `${b - a < 0 ? '-' : ''}${Math.abs(b - a)}/((${P(1, a)})(${P(1, b)}))`, et: [`Posons $u(x)=\\dfrac{${T(P(1, a))}}{${T(P(1, b))}}$, de sorte que $f=\\ln(u)$. On calcule d’abord la dérivée de $u$, pour $x\\neq ${-b}$ :`, EL("u'(x)", `(1@(${P(1, b)})-(${P(1, a)})@1)/(${P(1, b)})^2`, `${rw(b - a, 1)}/(${P(1, b)})^2`), `Or $u(x)>0$ si et seulement si $x<${-Math.max(a, b)}$ ou $x>${-Math.min(a, b)}$. Pour un tel réel $x$, on a`, D1("$\\dfrac{u'(x)}{u(x)}", `(${b - a}/(${P(1, b)})^2)@((${P(1, b)})/(${P(1, a)}))`)] }; },
      r => { const a = r.p([-3, -2, 2, 3, 4]), b = r.i(1, 6); return { q: `e^(${P(a, 0)})/(${P(1, b)})`, a: `((${P(a, a * b - 1)})e^(${P(a, 0)}))/(${P(1, b)})^2`, et: [`Posons $u(x)=${EX(P(a, 0))}$ et $v(x)=${T(P(1, b))}$, de sorte que $f=\\dfrac{u}{v}$. On a $u'(x)=${T(co(a, `e^(${P(a, 0)})`))}$ et $v'(x)=1$. Pour tout réel $x\\neq ${-b}$,`, D1("$\\dfrac{u'(x)v(x)-u(x)v'(x)}{v(x)^2}", `(${co(a, `e^(${P(a, 0)})`)}(${P(1, b)})-e^(${P(a, 0)}))/(${P(1, b)})^2`, `((${co(a, `(${P(1, b)})`)}-1)e^(${P(a, 0)}))/(${P(1, b)})^2`)] }; },
      r => { const a = r.i(1, 7), b = r.i(1, 9); return { q: `sqrt(${P(a, 0, b)})`, a: `(${P(a, 0)})/sqrt(${P(a, 0, b)})`, et: [`Posons $u(x)=${T(P(a, 0, b))}$. La fonction $u$ est dérivable et strictement positive sur $\\mathbb{R}$, avec $u'(x)=${2 * a}x$. Comme $f=\\sqrt{u}$, on a, pour tout réel $x$,`, D1("$\\dfrac{u'(x)}{2\\sqrt{u(x)}}", `(${2 * a}x)/(2sqrt(${P(a, 0, b)}))`)] }; },
      r => { const a = r.z(6), n = r.i(1, 3); return { q: `(ln(x)${sg(a)})/x${n > 1 ? '^' + n : ''}`, a: `(${1 - n * a ? 1 - n * a : ''}-${n > 1 ? n : ''}ln(x))/x^${n + 1}`, et: [`Posons $u(x)=\\ln(x)${sg(a)}$ et $v(x)=${T(pw('x', n))}$, de sorte que $f=\\dfrac{u}{v}$. Pour tout réel $x>0$, on a $u'(x)=\\dfrac{1}{x}$ et $v'(x)=${n > 1 ? T(`${n}${pw('x', n - 1)}`) : 1}$, d’où`, D1("$\\dfrac{u'(x)v(x)-u(x)v'(x)}{v(x)^2}", n > 1 ? `((1/x)@x^${n}-(ln(x)${sg(a)})@${n}${pw('x', n - 1)})/(x^${n})^2` : `((1/x)@x-(ln(x)${sg(a)})@1)/x^2`, ...(n > 1 ? [`(${pw('x', n - 1)}(1-${n}(ln(x)${sg(a)})))/x^${2 * n}`, `(1-${n}(ln(x)${sg(a)}))/x^${n + 1}`] : [`(1-(ln(x)${sg(a)}))/x^2`]))] }; },
      r => { const a = r.z(6), b = r.i(1, 7); if (!(a + b)) return; return { q: `(e^x${sg(-a)})/(e^x+${b})`, a: `(${co(a + b, 'e^x')})/(e^x+${b})^2`, et: [`Posons $u(x)=\\mathrm{e}^{x}${sg(-a)}$ et $v(x)=\\mathrm{e}^{x}+${b}$, de sorte que $f=\\dfrac{u}{v}$. Ces fonctions sont dérivables sur $\\mathbb{R}$, avec $u'(x)=v'(x)=\\mathrm{e}^{x}$, et $v$ ne s’annule pas. Pour tout réel $x$,`, D1("$\\dfrac{u'(x)v(x)-u(x)v'(x)}{v(x)^2}", `(e^x(e^x+${b})-(e^x${sg(-a)})e^x)/(e^x+${b})^2`, `(e^(2x)${cp(b, 'e^x')}-e^(2x)${cp(a, 'e^x')})/(e^x+${b})^2`)] }; },
      r => { const a = r.i(1, 4), b = r.z(6), k = r.i(2, 5); return { q: `(${P(a, b)})ln(${P(k, 0)})`, a: `${co(a, `ln(${P(k, 0)})`)}+(${P(a, b)})/x`, et: [`Pour tout réel $x>0$, posons $u(x)=${T(P(a, b))}$ et $v(x)=\\ln(${k}x)$. On a $u'(x)=${a}$ et $v'(x)=\\dfrac{${k}}{${k}x}=\\dfrac{1}{x}$. Comme $f=uv$, pour tout réel $x>0$,`, D1("$u'(x)v(x)+u(x)v'(x)", `${co(a, `ln(${k}x)`)}+(${P(a, b)})@(1/x)`)] }; }]],
  };
  for (const t in N3) { const h = themes[t]; h.g = { 0: h.g[1], 1: h.g[2], 2: h.g[3], 3: N3[t][1] }; h.niv.push(N3[t][0]); }
  themes.dev.ex = '(2x-3)(x+4)'; themes.fac.ex = '9x^2-25'; themes.equ.ex = '2x^2-5x+3=0'; themes.ine.ex = '(x^2-x-6)/(x-1)>=0'; themes.der.ex = 'x^2*e^(3x)';

  const pi = '+inf', mi = '-inf', sgn = k => k > 0 ? pi : mi, bout = r => r.b() ? pi : mi;
  themes.lim = { nom: 'Limites', c: 'Déterminer la limite.', k: 'lim', niv: ['Polynômes', 'Quotients, limites en un réel', 'Composition et comparaison', 'Croissances comparées'], exl: ['(x^2+3x)e^x', mi],
    g: {
      0: [r => { const n = r.i(2, 3), c = [r.z(5)]; for (let i = 0; i < n; i++) c.push(r.z(9)); const at = bout(r); return { q: P(...c), at, a: sgn(c[0] * (at === mi && n % 2 ? -1 : 1)), et: [`On met en facteur la plus grande puissance de $x$. Pour tout réel $x\\neq 0$,`, EG(null, Fs(c)), `Or ${LI(Gs(c), at, '' + c[0])} et ${LI(`x^${n}`, at, at === mi && n % 2 ? mi : pi)}. Par produit, $§$.`] }; }],
      1: [r => { const n = r.i(1, 3), m = r.i(1, 3), u = [r.z(6)], v = [r.z(5)]; for (let i = 0; i < n; i++) u.push(r.z(7)); for (let i = 0; i < m; i++) v.push(r.z(7)); const at = bout(r), s = u[0] / v[0] * (at === mi && (n - m) % 2 ? -1 : 1); return { q: `(${P(...u)})/(${P(...v)})`, at, a: n === m ? fr(u[0], v[0]) : n < m ? '0' : sgn(s), et: ['On met en facteur la plus grande puissance de $x$ au numérateur et au dénominateur. Pour $x$ assez grand en valeur absolue,', EG(null, `(${Fs(u)})/(${Fs(v)})`, n === m ? `(${Gs(u)})/(${Gs(v)})` : n > m ? `${pw('x', n - m)}@((${Gs(u)})/(${Gs(v)}))` : `(1/${pw('x', m - n)})@((${Gs(u)})/(${Gs(v)}))`), n === m ? `Or le numérateur tend vers $${u[0]}$ et le dénominateur vers $${v[0]}$. Par quotient, $§$.` : `Or ${LI(`(${Gs(u)})/(${Gs(v)})`, at, fr(u[0], v[0]))} et ${n > m ? LI(pw('x', n - m), at, at === mi && (n - m) % 2 ? mi : pi) : LI(`1/${pw('x', m - n)}`, at, '0')}. Par produit, $§$.`] }; },
        r => { const a = r.z(5), b = r.z(8), c = r.z(5), m = r.b() ? 1 : -1, d = r.b() ? '+' : '-', k = a * c + b; if (!k) return; const den = m * (d === '+' ? 1 : -1); return { q: `(${P(a, b)})/(${P(m, -m * c)})`, at: c + d, a: sgn(k * den), et: ['On a d’une part', { t: `${lm(P(a, b), c + d)}=${T(`${a}@(${c})${sg(b)}`)}=${k}` }, `et d’autre part ${LI(P(m, -m * c), c + d, '0')}.`, `De plus, si $x${d === '+' ? '>' : '<'}${c}$, alors $${T(P(m, -m * c))}${den > 0 ? '>' : '<'}0$ : le dénominateur tend vers $0$ en restant strictement ${den > 0 ? 'positif' : 'négatif'}.`, `Comme $${k}${k > 0 ? '>' : '<'}0$, on obtient par quotient $§$.`] }; },
        r => { const a = r.z(5), b = r.z(8), c = r.z(4), k = a * c + b; if (!k) return; return { q: `(${P(a, b)})/(${P(1, -c)})^2`, at: '' + c, a: sgn(k), et: ['On a d’une part', { t: `${lm(P(a, b), '' + c)}=${T(`${a}@(${c})${sg(b)}`)}=${k}` }, `et d’autre part ${LI(`(${P(1, -c)})^2`, '' + c, '0')}.`, `De plus, $\\left(${T(P(1, -c))}\\right)^2>0$ pour tout réel $x\\neq ${c}$ : le dénominateur tend vers $0$ en restant strictement positif.`, `Comme $${k}${k > 0 ? '>' : '<'}0$, on obtient par quotient $§$.`] }; }],
      2: [r => { const k = r.i(1, 5), c = r.i(1, 3), b = r.z(9), d = r.i(1, 9); return { q: `sqrt((${P(k * k * c, b)})/(${P(c, d)}))`, at: pi, a: '' + k, et: ['On étudie d’abord la limite du quotient qui est sous la racine. Pour tout réel $x>0$ assez grand,', EG(`(${P(k * k * c, b)})/(${P(c, d)})`, `(${Fs([k * k * c, b])})/(${Fs([c, d])})`, `(${Gs([k * k * c, b])})/(${Gs([c, d])})`), `Ainsi, ${LI(`(${P(k * k * c, b)})/(${P(c, d)})`, pi, fr(k * k * c, c))}. Or $\\displaystyle\\lim_{X\\to ${k * k}}\\sqrt{X}=\\sqrt{${k * k}}=${k}$. Par composition, $§$.`] }; },
        r => { const a = r.z(5), b = r.z(7), at = bout(r), up = (a > 0) === (at === pi); return { q: `e^(${P(a, b)})`, at, a: up ? pi : '0', et: [`On a ${LI(P(a, b), at, up ? pi : mi)}. Or $\\displaystyle\\lim_{X\\to ${up ? '+' : '-'}\\infty}\\mathrm{e}^{X}=${up ? '+\\infty' : '0'}$. Par composition, $§$.`] }; },
        r => { const c = r.i(1, 3), k = r.z(4), b = r.z(8), d = r.z(8); if (b === k * d) return; const at = bout(r); return { q: `e^((${P(c * k, b)})/(${P(c, d)}))`, at, a: k === 1 ? 'e' : `e^(${k})`, et: ['On étudie d’abord la limite de l’exposant. Pour $x$ assez grand en valeur absolue,', EG(`(${P(c * k, b)})/(${P(c, d)})`, `(${Fs([c * k, b])})/(${Fs([c, d])})`, `(${Gs([c * k, b])})/(${Gs([c, d])})`), `Ainsi, ${LI(`(${P(c * k, b)})/(${P(c, d)})`, at, '' + k)}. Or $\\displaystyle\\lim_{X\\to ${k}}\\mathrm{e}^{X}=${T(k === 1 ? 'e' : `e^(${k})`)}$. Par composition, $§$.`] }; },
        r => { const a = r.z(5), b = r.i(2, 7), f = r.p(['sin', 'cos']), at = bout(r); return { q: `${P(a, 0)}+${b}${f}(x)`, at, a: sgn(a * (at === pi ? 1 : -1)), et: [`Pour tout réel $x$, on a $-1\\leqslant\\${f}(x)\\leqslant 1$, donc`, { t: `${T(P(a, -b))}\\leqslant ${T(P(a, 0))}+${b}\\${f}(x)\\leqslant ${T(P(a, b))}.` }, (a > 0) === (at === pi) ? `Or ${LI(P(a, -b), at, pi)}. Par comparaison (avec l’inégalité de gauche), $§$.` : `Or ${LI(P(a, b), at, mi)}. Par comparaison (avec l’inégalité de droite), $§$.`] }; },
        r => { const a = r.z(6), b = r.i(2, 7), f = r.p(['sin', 'cos']); return { q: `(${P(a, 0)}+${b}${f}(x))/x`, at: pi, a: '' + a, et: ['Pour tout réel $x>0$,', EG(null, `${a}+(${b}${f}(x))/x`), `De plus, $-1\\leqslant\\${f}(x)\\leqslant 1$, donc, comme $x>0$,`, { t: `-\\dfrac{${b}}{x}\\leqslant\\dfrac{${b}\\${f}(x)}{x}\\leqslant\\dfrac{${b}}{x}.` }, `Or ${LI(`-${b}/x`, pi, '0')} et ${LI(`${b}/x`, pi, '0')}. D’après le théorème des gendarmes, ${LI(`(${b}${f}(x))/x`, pi, '0')}. Par somme, $§$.`] }; }],
      3: [r => { const c = [r.z(4), r.z(6), r.z(6)]; return { q: `(${P(...c)})e^x`, at: mi, a: '0', et: ['On développe. Pour tout réel $x$,', EG(null, `${co(c[0], 'x^2*e^x')}${cp(c[1], 'x*e^x')}${cp(c[2], 'e^x')}`), `Par croissances comparées, ${LI('x^2*e^x', mi, '0')} et ${LI('x*e^x', mi, '0')}. De plus, ${LI('e^x', mi, '0')}. Par somme, $§$.`] }; },
        r => { const n = r.i(1, 3), k = r.i(2, 9), a = r.i(1, 4); return { q: `${co(a, 'e^x')}-${k}x${n > 1 ? '^' + n : ''}`, at: pi, a: pi, et: ['On met $\\mathrm{e}^{x}$ en facteur. Pour tout réel $x$,', EG(null, `e^x(${a}-${k}@(${pw('x', n)}/e^x))`), `Par croissances comparées, ${LI(`${pw('x', n)}/e^x`, pi, '0')}, donc la parenthèse tend vers $${a}$. Or ${LI('e^x', pi, pi)}. Par produit, $§$.`] }; },
        r => { const a = r.z(6), b = r.z(6), c = r.i(1, 5), d = r.i(1, 6), at = bout(r); if (a * d === b * c) return; return { q: `(${co(a, 'e^x')}${sg(b)})/(${co(c, 'e^x')}+${d})`, at, a: at === pi ? fr(a, c) : fr(b, d), et: at === pi ? ['On met $\\mathrm{e}^{x}$ en facteur au numérateur et au dénominateur. Pour tout réel $x$,', EG(null, `(e^x(${a}${cp(b, 'e^(-x)')}))/(e^x(${c}${cp(d, 'e^(-x)')}))`, `(${a}${cp(b, 'e^(-x)')})/(${c}${cp(d, 'e^(-x)')})`), `Or ${LI('e^(-x)', pi, '0')}, donc le numérateur tend vers $${a}$ et le dénominateur vers $${c}$. Par quotient, $§$.`] : [`On sait que ${LI('e^x', mi, '0')}, donc il n’y a pas de forme indéterminée ici. Ainsi, ${LI(`${co(a, 'e^x')}${sg(b)}`, mi, '' + b)} et ${LI(`${co(c, 'e^x')}+${d}`, mi, '' + d)}. Par quotient, $§$.`] }; },
        r => { const a = r.z(4) * 2; return { q: `sqrt(${P(1, a, 0)})-x`, at: pi, a: '' + a / 2, et: [`On multiplie et on divise par l’expression conjuguée. Pour tout réel $x>${Math.max(0, -a)}$,`, EG(null, `((sqrt(${P(1, a, 0)})-x)(sqrt(${P(1, a, 0)})+x))/(sqrt(${P(1, a, 0)})+x)`, `(${P(1, a, 0)}-x^2)/(sqrt(${P(1, a, 0)})+x)`, `(${P(a, 0)})/(x*sqrt(1${a < 0 ? '-' : '+'}${Math.abs(a)}/x)+x)`, `${a}/(sqrt(1${a < 0 ? '-' : '+'}${Math.abs(a)}/x)+1)`), `Or ${LI(`sqrt(1${a < 0 ? '-' : '+'}${Math.abs(a)}/x)`, pi, '1')}, donc le dénominateur tend vers $2$. Par quotient, $§$.`] }; },
        r => { const a = r.z(5), b = r.z(8); return { q: `(${P(a, b)})/e^x`, at: mi, a: sgn(-a), et: [`On a ${LI(P(a, b), mi, a > 0 ? mi : pi)}. De plus, ${LI('e^x', mi, '0')} et $\\mathrm{e}^{x}>0$ pour tout réel $x$ : le dénominateur tend vers $0$ en restant strictement positif. Par quotient, $§$.`] }; },
        r => { const n = r.i(1, 3), b = r.z(6), k = r.i(1, 3); return { q: `(x${n > 1 ? '^' + n : ''}${sg(b)})e^(${P(-k, 0)})`, at: pi, a: '0', et: ['On développe. Pour tout réel $x$,', EG(null, `${pw('x', n)}*e^(${P(-k, 0)})${cp(b, `e^(${P(-k, 0)})`)}`), `Par croissances comparées, ${LI(`${pw('x', n)}*e^(${P(-k, 0)})`, pi, '0')}. De plus, ${LI(`e^(${P(-k, 0)})`, pi, '0')}. Par somme, $§$.`] }; },
        r => { const a = r.z(5), d = r.b() ? '+' : '-', up = (a > 0) === (d === '+'); return { q: `e^(${a}/x)`, at: '0' + d, a: up ? pi : '0', et: [`On a ${LI(`${a}/x`, '0' + d, up ? pi : mi)}. Or $\\displaystyle\\lim_{X\\to ${up ? '+' : '-'}\\infty}\\mathrm{e}^{X}=${up ? '+\\infty' : '0'}$. Par composition, $§$.`] }; }],
    } };
  /* ---------- « Fractions et racines » et « Ln et exp », tirés de l'ancien thème « num » ---------- */
  const IRR = 'Écrire sous forme de fraction irréductible.', num = themes.num; delete themes.num;
  themes.frac = { nom: 'Fractions et racines', c: 'Calculer.', k: 'expr', ex: '(2/3-1/4):(5/6)', niv: ['Sommes de fractions', 'Calculs enchaînés', 'Puissances, fractions à étages', 'Racines carrées'],
    g: { 0: num.g[0], 1: num.g[1],
      2: [r => { const a = r.i(1, 7), b = r.i(2, 5), c = r.i(1, 4), d = r.i(1, 4), e = r.i(1, 7), f = r.i(2, 5); if (gcd(a, b) > 1 || gcd(e, f) > 1 || d * f === e) return; return { q: `(${a}/${b}+${c})/(${d}-${e}/${f})`, a: fr((a + c * b) * f, b * (d * f - e)), f: 'frac', c: IRR, et: [E(`(${a}/${b}+${fm(c, 1, b)})/(${fm(d, 1, f)}-${e}/${f})`, `(${rw(a + c * b, b)})/(${rw(d * f - e, f)})`, `(${rw(a + c * b, b)})@(${rw(f, d * f - e)})`, rw((a + c * b) * f, b * (d * f - e)))] }; },
        r => { const [p, q] = r.p([[2, 3], [2, 5], [3, 5]]), a = r.i(2, 6), b = r.i(1, 5), c = r.i(2, 6), d = r.i(1, 5), u = a - c, v = b - d; if (!u || !v || Math.abs(u) > 3 || Math.abs(v) > 2) return; return { q: `(${p}^${a}*${q}^${b})/(${p}^${c}*${q}^${d})`, a: fr((u > 0 ? p ** u : 1) * (v > 0 ? q ** v : 1), (u < 0 ? p ** -u : 1) * (v < 0 ? q ** -v : 1)), f: 'frac', c: IRR, et: [E(`${p}^(${a}-${c})@${q}^(${b}-${d})`, `${p}^(${u})@${q}^(${v})`, ...(u < 0 || v < 0 ? [`${u > 0 ? pw(p, u) : ''}${v > 0 ? pw(q, v) : ''}${u < 0 && v < 0 ? '1' : ''}/(${[u < 0 ? pw(p, -u) : '', v < 0 ? pw(q, -v) : ''].filter(Boolean).join('@')})`] : []))] }; },
        r => { const a = r.i(1, 5), b = r.i(2, 5), c = r.i(1, 7), d = r.i(2, 6), m = r.b() ? 1 : -1; if (gcd(a, b) > 1 || gcd(c, d) > 1 || a * a * d + m * c * b * b === 0) return; return { q: `(${a}/${b})^2${m > 0 ? '+' : '-'}${c}/${d}`, a: fr(a * a * d + m * c * b * b, b * b * d), f: 'frac', c: IRR, et: [E(`${a}^2/${b}^2${m > 0 ? '+' : '-'}${c}/${d}`, `${a * a}/${b * b}${m > 0 ? '+' : '-'}${c}/${d}`, `${fm(a * a, b * b, d)}${m > 0 ? '+' : '-'}${fm(c, d, b * b)}`, rw(a * a * d + m * c * b * b, b * b * d))] }; }],
      3: [N3.num[1][0],
        r => { const a = r.i(1, 6), b = r.p([2, 3, 5, 6, 7]), m = r.b() ? 1 : -1; return { q: `(${a}${m > 0 ? '+' : '-'}sqrt(${b}))^2`, a: `${a * a + b}${m > 0 ? '+' : '-'}${2 * a}sqrt(${b})`, f: 'rac2', c: 'Développer et réduire.', et: [E(`${a}^2${m > 0 ? '+' : '-'}2@${a}@sqrt(${b})+(sqrt(${b}))^2`, `${a * a}${m > 0 ? '+' : '-'}${2 * a}sqrt(${b})+${b}`)] }; },
        r => { const b = r.p([2, 3, 5, 6, 7]), k = r.i(1, 9), g = gcd(k, b), n = k / g, d = b / g; return { q: `${k}/sqrt(${b})`, a: `${n > 1 ? n : ''}sqrt(${b})${d > 1 ? '/' + d : ''}`, f: 'den', c: 'Écrire sans racine carrée au dénominateur.', et: [E(`(${k}@sqrt(${b}))/(sqrt(${b})@sqrt(${b}))`, `(${co(k, `sqrt(${b})`)})/${b}`)] }; }] } };
  const UNE = 'Écrire avec une seule exponentielle.', LNX = 'Écrire en fonction de ln(x), pour x > 0.';
  themes.lnexp = { nom: 'Ln et exp', c: 'Calculer.', k: 'expr', ex: '2ln(3)+ln(5)', niv: ['Premières règles', 'Propriétés de ln et de exp', 'Calculs mêlés', 'Avec une variable'],
    g: {
      0: [r => { const a = r.i(2, 9), b = r.i(2, 9); if (a === b) return; return { q: `ln(${a})+ln(${b})`, a: `ln(${a * b})`, f: 'ln', c: 'Écrire avec un seul logarithme.', et: [E(`ln(${a}@${b})`)] }; },
        r => { const a = r.z(8), b = r.z(8), n = a + b; if (!n || n === 1) return; return { q: `e^(${a})*e^(${b})`, a: `e^(${n})`, f: 'exp', c: UNE, et: [E(`e^(${a}${sg(b)})`)] }; },
        r => { const a = r.i(2, 9), b = r.i(2, 9); return { q: `ln(${a * b})-ln(${b})`, a: `ln(${a})`, f: 'ln', c: 'Écrire avec un seul logarithme.', et: [E(`ln(${a * b}/${b})`)] }; },
        r => { const a = r.z(7), b = r.i(2, 5); return { q: `(e^(${a}))^${b}`, a: `e^(${a * b})`, f: 'exp', c: UNE, et: [E(`e^(${a}@${b})`)] }; },
        r => { const a = r.i(2, 9), b = r.z(9); if (a + b === 0) return; return { q: `e^(ln(${a}))+ln(e^(${b}))`, a: '' + (a + b), f: 'frac', et: [E(`${a}${sg(b)}`)] }; }],
      1: num.g[2], 2: N3.num[1].slice(1),
      3: [r => { const a = r.z(5), b = r.z(7), c = r.z(5), d = r.z(7); if (!(a + c) || !(b + d)) return; return { q: `e^(${P(a, b)})*e^(${P(c, d)})`, a: `e^(${P(a + c, b + d)})`, f: 'ex1', c: UNE, et: [E(`e^(${P(a, b)}${sP(c, d)})`)] }; },
        r => { const a = r.i(2, 5), b = r.i(2, 5), c = r.i(1, 7), k = a + b - c; if (!k) return; return { q: `ln(x^${a})+ln(x^${b})-${c > 1 ? c : ''}ln(x)`, a: co(k, 'ln(x)'), f: 'lnx', c: LNX, et: ['Pour tout réel $x>0$,', E(`${a}ln(x)+${b}ln(x)-${co(c, 'ln(x)')}`, `(${a}+${b}-${c})ln(x)`)] }; },
        r => { const a = r.z(5), b = r.z(7), c = r.z(5), d = r.z(7); if (a === c || b === d) return; return { q: `e^(${P(a, b)})/e^(${P(c, d)})`, a: `e^(${P(a - c, b - d)})`, f: 'ex1', c: UNE, et: [E(`e^({${P(a, b)}}-{${P(c, d)}})`, `e^(${P(a, b)}${sP(-c, -d)})`)] }; },
        r => { const a = r.z(6), b = r.i(2, 6); return { q: `ln(e^(${a})*x^${b})`, a: `${a}+${b}ln(x)`, f: 'lnx', c: LNX, et: ['Pour tout réel $x>0$,', E(`ln(e^(${a}))+ln(x^${b})`)] }; },
        r => { const a = r.z(4), b = r.z(5), n = r.i(2, 4), c = r.z(5); if (a * n + c === 0) return; return { q: `(e^(${P(a, b)}))^${n}*e^(${P(c, 0)})`, a: `e^(${P(a * n + c, b * n)})`, f: 'ex1', c: UNE, et: [E(`e^(${n}(${P(a, b)}))@e^(${P(c, 0)})`, `e^(${P(a * n, b * n)})@e^(${P(c, 0)})`, `e^(${P(a * n, b * n)}${sP(c, 0)})`)] }; }] } };

  /* ---------- « Primitives et intégrales » : b = [A, B] sont les bornes, m = 1 pour une valeur moyenne ---------- */
  const EX = u => `\\mathrm{e}^{${T(u)}}`, cro = (F, A, B) => `\\left[${T(F)}\\right]_{${T(`${A}`)}}^{${T(`${B}`)}}`;
  const E1I = (q, F, A, B, ...m) => ({ e: [null, '$' + cro(F, A, B), enb(F, A, B), ...m, null] });
  const integ = (q, A, B, a, et) => ({ q, b: ['' + A, '' + B], a, f: 'val', c: 'Calculer l’intégrale.', et });
  const POS = 'Donner une primitive de f sur ]0 ; +∞[.';
  themes.prim = { nom: 'Primitives et intégrales', c: 'Donner une primitive de f.', k: 'expr', f: 'prim', ext: '\\int_0^1 (2x+1)\\,\\mathrm{e}^{x}\\,\\mathrm{d}x', niv: ['Primitives usuelles', 'Formes composées', 'Intégrales', 'Par parties, valeur moyenne'],
    g: {
      0: [r => { const a = r.z(4), b = r.z(6), c = r.z(9); return { q: P(3 * a, 2 * b, c), a: P(a, b, c, 0), et: ['Pour tout réel $x$, on a', EL('f(x)', `${km(a, '3x^2')}${kp(b, '2x')}${sg(c)}`), 'Or $x\\longmapsto 3x^2$ a pour primitive $x\\longmapsto x^3$, et $x\\longmapsto 2x$ a pour primitive $x\\longmapsto x^2$. Une primitive de $f$ sur $\\mathbb{R}$ est donc la fonction $F$ définie par', EL('F(x)', null)] }; },
        r => { const a = r.z(7), b = r.z(6); return { q: `${co(a, 'e^x')}${cp(2 * b, 'x')}`, a: `${co(a, 'e^x')}${cp(b, 'x^2')}`, et: ['Pour tout réel $x$, on a', EL('f(x)', `${co(a, 'e^x')}${kp(b, '2x')}`), 'Or la fonction exponentielle est sa propre primitive et $x\\longmapsto 2x$ a pour primitive $x\\longmapsto x^2$. Une primitive de $f$ sur $\\mathbb{R}$ est donc la fonction $F$ définie par', EL('F(x)', null)] }; },
        r => { const a = r.z(9), b = r.z(9); return { q: `${a}/x${sg(b)}`, a: `${co(a, 'ln(x)')}${cp(b, 'x')}`, c: POS, et: ['Pour tout réel $x>0$, on a', EL('f(x)', `${km(a, '(1/x)')}${sg(b)}`), 'Or $x\\longmapsto\\dfrac{1}{x}$ a pour primitive $\\ln$ sur $]0\\,;+\\infty[$. Une primitive de $f$ sur $]0\\,;+\\infty[$ est donc la fonction $F$ définie par', EL('F(x)', null)] }; },
        r => { const a = r.z(9), b = r.z(9); return { q: `${a}/x^2${sg(b)}`, a: `${-a}/x${cp(b, 'x')}`, c: POS, et: ['Pour tout réel $x>0$, on a', EL('f(x)', `${km(-a, '(-1/x^2)')}${sg(b)}`), 'Or $x\\longmapsto-\\dfrac{1}{x^2}$ a pour primitive $x\\longmapsto\\dfrac{1}{x}$ sur $]0\\,;+\\infty[$. Une primitive de $f$ sur $]0\\,;+\\infty[$ est donc la fonction $F$ définie par', EL('F(x)', null)] }; },
        r => { const a = r.i(1, 9), b = r.z(5); return { q: `${a}/sqrt(x)${cp(2 * b, 'x')}`, a: `${2 * a}sqrt(x)${cp(b, 'x^2')}`, c: POS, et: ['Pour tout réel $x>0$, on a', EL('f(x)', `${2 * a}@(1/(2sqrt(x)))${kp(b, '2x')}`), 'Or $x\\longmapsto\\dfrac{1}{2\\sqrt{x}}$ a pour primitive $x\\longmapsto\\sqrt{x}$ sur $]0\\,;+\\infty[$. Une primitive de $f$ sur $]0\\,;+\\infty[$ est donc la fonction $F$ définie par', EL('F(x)', null)] }; }],
      1: [r => { const a = r.z(6), m = r.i(1, 5), b = r.z(8); if (Math.abs(a) === 1) return; return { q: `${m * a}e^(${P(a, b)})`, a: `${m > 1 ? m : ''}e^(${P(a, b)})`, et: [`Posons $u(x)=${T(P(a, b))}$, de sorte que $u'(x)=${a}$. Pour tout réel $x$, on a`, EL('f(x)', `${km(m, `(${a})`)}@e^(${P(a, b)})`, `$${m > 1 ? m : ''}u'(x)\\,\\mathrm{e}^{u(x)}`), "Or $u'\\,\\mathrm{e}^{u}$ a pour primitive $\\mathrm{e}^{u}$. Une primitive de $f$ sur $\\mathbb{R}$ est donc la fonction $F$ définie par", EL('F(x)', null)] }; },
        r => { const a = r.i(2, 6), b = r.z(8), n = r.i(2, 5); return { q: `${a}(${P(a, b)})^${n}`, a: `(${P(a, b)})^${n + 1}/${n + 1}`, et: [`Posons $u(x)=${T(P(a, b))}$, de sorte que $u'(x)=${a}$. Pour tout réel $x$, on a`, EL('f(x)', `$u'(x)\\,u(x)^{${n}}`), `Or $u'\\,u^{${n}}$ a pour primitive $\\dfrac{u^{${n + 1}}}{${n + 1}}$. Une primitive de $f$ sur $\\mathbb{R}$ est donc la fonction $F$ définie par`, EL('F(x)', null)] }; },
        r => { const a = r.i(1, 5), b = r.i(1, 9); return { q: `(${2 * a}x)/(${P(a, 0, b)})`, a: `ln(${P(a, 0, b)})`, et: [`Posons $u(x)=${T(P(a, 0, b))}$, de sorte que $u'(x)=${2 * a}x$. La fonction $u$ est strictement positive sur $\\mathbb{R}$ et, pour tout réel $x$,`, EL('f(x)', "$\\dfrac{u'(x)}{u(x)}"), "Or $\\dfrac{u'}{u}$ a pour primitive $\\ln(u)$, puisque $u>0$. Une primitive de $f$ sur $\\mathbb{R}$ est donc la fonction $F$ définie par", EL('F(x)', null)] }; },
        r => { const a = r.z(4), b = r.z(6); return { q: `${2 * a}x*e^(${P(a, 0, b)})`, a: `e^(${P(a, 0, b)})`, et: [`Posons $u(x)=${T(P(a, 0, b))}$, de sorte que $u'(x)=${2 * a}x$. Pour tout réel $x$, on a`, EL('f(x)', "$u'(x)\\,\\mathrm{e}^{u(x)}"), "Or $u'\\,\\mathrm{e}^{u}$ a pour primitive $\\mathrm{e}^{u}$. Une primitive de $f$ sur $\\mathbb{R}$ est donc la fonction $F$ définie par", EL('F(x)', null)] }; },
        r => { const a = r.i(1, 7), b = r.i(1, 9); return { q: `(${P(a, 0)})/sqrt(${P(a, 0, b)})`, a: `sqrt(${P(a, 0, b)})`, et: [`Posons $u(x)=${T(P(a, 0, b))}$, de sorte que $u'(x)=${2 * a}x$. La fonction $u$ est strictement positive sur $\\mathbb{R}$ et, pour tout réel $x$,`, EL('f(x)', `(${2 * a}x)/(2sqrt(${P(a, 0, b)}))`, "$\\dfrac{u'(x)}{2\\sqrt{u(x)}}"), "Or $\\dfrac{u'}{2\\sqrt{u}}$ a pour primitive $\\sqrt{u}$. Une primitive de $f$ sur $\\mathbb{R}$ est donc la fonction $F$ définie par", EL('F(x)', null)] }; }],
      2: [r => { const a = r.z(2), b = r.z(4), c = r.z(6), A = r.i(-1, 1), B = A + r.i(1, 2), F = x => a * x ** 3 + b * x * x + c * x; return integ(P(3 * a, 2 * b, c), A, B, '' + (F(B) - F(A)), [...prF(P(3 * a, 2 * b, c), P(a, b, c, 0), A, B, F), 'Ainsi,', E(`$${cro(P(a, b, c, 0), A, B)}`, `$F(${B})-F(${A})`, `${F(B)}-(${F(A)})`)]); },
        r => { const a = r.z(4), k = r.i(1, 4), B = r.i(1, 3); if (Math.abs(a * k) === 1) return; return integ(`${a * k}e^(${P(a, 0)})`, 0, B, `${k > 1 ? k : ''}e^(${a * B})-${k}`, [E1I(`${a * k}e^(${P(a, 0)})`, `${k > 1 ? k : ''}e^(${P(a, 0)})`, 0, B, `${co(k, `e^(${a * B})`)}-${co(k, 'e^0')}`)]); },
        r => { const a = r.i(1, 9), B = r.i(2, 9); return integ(`${a}/x`, 1, B, `${a > 1 ? a : ''}ln(${B})`, [E1I(`${a}/x`, `${a > 1 ? a : ''}ln(x)`, 1, B)]); },
        r => { const b = r.i(1, 6), B = r.i(1, 4), v = fr(B * B + b, b); return integ(`(2x)/(x^2+${b})`, 0, B, `ln(${v})`, [`La fonction $x\\longmapsto\\dfrac{2x}{x^2+${b}}$ est de la forme $\\dfrac{u'}{u}$, avec $u(x)=x^2+${b}>0$. Une primitive est donc $\\ln(u)$, d’où`, E1I(`(2x)/(x^2+${b})`, `ln(x^2+${b})`, 0, B, `ln(${B * B + b})-ln(${b})`, ...(b > 1 ? [`ln(${B * B + b}/${b})`] : []))]); },
        r => { const a = r.i(1, 9), A = r.i(1, 3), B = A + r.i(1, 3); return integ(`${a}/x^2`, A, B, fr(a * (B - A), A * B), [E1I(`${a}/x^2`, `-${a}/x`, A, B, `-${a}/${B}+${rw(a, A)}`, ...(A === 1 ? [`-${a}/${B}+${a * B}/${B}`] : [`-(${a}@${A})/(${B}@${A})+(${a}@${B})/(${A}@${B})`]), rw(a * (B - A), A * B))]); }],
      3: [r => { const a = r.z(5), b = r.z(6); if (a === b) return; return integ(`(${P(a, b)})e^x`, 0, 1, `${co(b, 'e')}${sg(a - b)}`, [`Pour tout réel $x$, posons $u(x)=${T(P(a, b))}$ et $v(x)=\\mathrm{e}^{x}$, de sorte que $u'(x)=${a}$ et $v'(x)=\\mathrm{e}^{x}$. Les fonctions $u$ et $v$ sont dérivables, de dérivées continues, sur $[0\\,;1]$. En intégrant par parties,`, E(`$${cro(`(${P(a, b)})e^x`, 0, 1)}-${itg(co(a, 'e^x'), 0, 1)}`, `$${T(a + b ? `${co(a + b, 'e')}${sg(-b)}` : '' + -b)}-${cro(co(a, 'e^x'), 0, 1)}`, `${a + b ? `${co(a + b, 'e')}${sg(-b)}` : -b}-(${co(a, 'e')}${sg(-a)})`)]); },
        r => { const n = r.i(1, 3), B = r.b() ? 'e' : '' + r.i(2, 3), N = n + 1; return integ(`x${n > 1 ? '^' + n : ''}*ln(x)`, 1, B, B === 'e' ? `(${n > 1 ? n : ''}e^${N}+1)/${N * N}` : `${B ** N % N ? `(${B ** N}ln(${B}))/${N}` : `${B ** N / N}ln(${B})`}-${fr(B ** N - 1, N * N)}`, [`Pour tout réel $x>0$, posons $u(x)=\\ln(x)$ et $v(x)=\\dfrac{x^{${N}}}{${N}}$, de sorte que $u'(x)=\\dfrac{1}{x}$ et $v'(x)=${T(pw('x', n))}$. Les fonctions $u$ et $v$ sont dérivables, de dérivées continues, sur $[1\\,;${T(B)}]$. En intégrant par parties,`, E(`$${cro(`x^${N}/${N}*ln(x)`, 1, B)}-${itg(`(x^${N}/${N})@(1/x)`, 1, B)}`, `$${T(B === 'e' ? `e^${N}/${N}` : `${B ** N}/${N}*ln(${B})`)}-${itg(`${pw('x', n)}/${N}`, 1, B)}`, `$${T(B === 'e' ? `e^${N}/${N}` : `${B ** N}/${N}*ln(${B})`)}-${cro(`x^${N}/${N * N}`, 1, B)}`, B === 'e' ? `e^${N}/${N}-(e^${N}/${N * N}-1/${N * N})` : `${B ** N}/${N}*ln(${B})-(${B ** N}/${N * N}-1/${N * N})`)]); },
        r => { const a = r.z(3), b = r.z(4), c = r.z(6), A = r.i(-2, 1), B = A + r.i(2, 3), F = x => a * x ** 3 + b * x * x + c * x; return { q: P(3 * a, 2 * b, c), b: ['' + A, '' + B], m: 1, a: fr(F(B) - F(A), B - A), f: 'val', c: `Calculer la valeur moyenne de f sur [${A} ; ${B}].`.replace(/-/g, '−'), et: [...prF('', P(a, b, c, 0), A, B, F), `La valeur moyenne de $f$ sur $[${A}\\,;${B}]$ est donc`, EL('\\mu', `$\\dfrac{1}{${B}-${A < 0 ? `(${A})` : A}}${itg(P(3 * a, 2 * b, c), A, B)}`, `$\\dfrac{1}{${B - A}}${cro(P(a, b, c, 0), A, B)}`, `$\\dfrac{1}{${B - A}}\\left(F(${B})-F(${A})\\right)`, `1/${B - A}@(${F(B)}-(${F(A)}))`, rw(F(B) - F(A), B - A), null)] }; },
        r => { const a = r.i(1, 5), b = r.z(6), B = r.i(1, 3); if (!(a + b) || a * B + a + b === 0) return; const k = a * B + a + b; return integ(`(${P(a, b)})e^(-x)`, 0, B, `${a + b}${cp(-k, `e^(-${B})`)}`, [`Pour tout réel $x$, posons $u(x)=${T(P(a, b))}$ et $v(x)=-\\mathrm{e}^{-x}$, de sorte que $u'(x)=${a}$ et $v'(x)=\\mathrm{e}^{-x}$. Les fonctions $u$ et $v$ sont dérivables, de dérivées continues, sur $[0\\,;${B}]$. En intégrant par parties,`, E(`$${cro(`-(${P(a, b)})e^(-x)`, 0, B)}-${itg(co(-a, 'e^(-x)'), 0, B)}`, `$${T(`${a * B + b ? `${co(-a * B - b, `e^(-${B})`)}${sg(b)}` : b}`)}+${itg(co(a, 'e^(-x)'), 0, B)}`, `$${T(`${a * B + b ? `${co(-a * B - b, `e^(-${B})`)}${sg(b)}` : b}`)}+${cro(co(-a, 'e^(-x)'), 0, B)}`, `${a * B + b ? `${co(-a * B - b, `e^(-${B})`)}${sg(b)}` : b}-${co(a, `e^(-${B})`)}+${a}`)]); }],
    } };
  const atx = at => at === pi ? '+' + inf : at === mi ? '-' + inf : /[+-]$/.test(at) && at.length > 1 ? at.slice(0, -1) + '^{' + at.slice(-1) + '}' : at;
  const limq = (q, at) => { const n = parse(q, 1); return `\\lim_{x\\to ${atx(at)}}` + (sum(n) ? `\\left(${tx(n)}\\right)` : tx(n)); };
  const lval = s => { s = s.trim().replace(/−/g, '-').replace(/∞|\\?infini|oo/gi, 'inf'); return /^\+?inf$/i.test(s) ? Infinity : /^-inf$/i.test(s) ? -Infinity : ev(parse(s)); };
  const inter = s => { const L = []; const reste = s.replace(/\s/g, '').replace(/^S=/i, '').replace(/([\[\]])([^;\[\]]+);([^;\[\]]+)([\[\]])/g, (m, a, b, c, d) => { L.push([a, lval(b), lval(c), d]); return '#'; }); if (!/^#([U∪]#)*$/i.test(reste)) throw 0; return L.sort((a, b) => a[1] - b[1]); };
  const detex = s => s.replace('S=', '').replace(/\\dfrac\{(\d+)\}\{(\d+)\}/g, '$1/$2').replace(/\\left|\\right|\\,/g, '').replace(/\\infty/g, 'inf').replace(/\\cup/g, 'U').replace(/\\ln/g, 'ln');

  const op = { '<': '<', '>': '>', '<=': '\\leqslant ', '>=': '\\geqslant ' };
  function rel(s) { const m = /^(.*?)(<=|>=|<|>|=)(.*)$/.exec(s); return m ? T(m[1]) + (op[m[2]] || '=') + T(m[3]) : T(s); }

  function planche(th, niv, num, n = 10) {
    const R = rng(`${th}-${niv}-${num}`), t = themes[th], G = t.g[niv], out = [], vus = new Set();
    const r = { i: (a, b) => a + Math.floor(R() * (b - a + 1)), b: () => R() < .5, p: l => l[Math.floor(R() * l.length)], z: m => { const v = 1 + Math.floor(R() * m); return R() < .5 ? v : -v; } };
    const d = r.i(0, G.length - 1);
    while (out.length < n) {
      const e = G[(out.length + d) % G.length](r); if (!e) continue;
      if (e.L) e.q = e.L[0] + e.o + e.L[1];
      if (vus.has(e.q)) continue; vus.add(e.q);
      e.th = th; e.j = (out.length + d) % G.length; e.k = t.k; e.f = e.f || t.f; e.c = e.c || t.c;
      if (e.L) { e.a = detex(e.s); e.k = 'int'; }
      e.tq = e.b && !e.m ? `\\int_{${T(e.b[0])}}^{${T(e.b[1])}}${sum(parse(e.q)) ? `\\left(${T(e.q)}\\right)` : T(e.q)}\\,\\mathrm{d}x` : e.at ? limq(e.q, e.at) : (th === 'der' || e.f === 'prim' || e.m ? 'f(x)=' : '') + rel(e.q);
      e.ta = e.s || (e.k === 'lim' ? (e.a === pi ? '+' + inf : e.a === mi ? '-' + inf : T(e.a)) : e.k === 'set' ? SS(e.a) : (th === 'der' ? "f'(x)=" : e.f === 'prim' ? 'F(x)=' : '') + T(e.a));
      finit(e); out.push(e);
    }
    return out;
  }

  // Complète le corrigé : énoncé et réponse à leur place, sens de l'inégalité, membres répétés retirés
  function finit(e) {
    const fini = e.k === 'set' ? e.a.map(v => 'x=' + v).join(' ou ') : e.a;
    e.et = e.et.flatMap(p => {
      if (typeof p === 'string' && e.k === 'lim' && p.endsWith(' $§$.')) return [p.slice(0, -5), { t: e.tq + '=' + e.ta + '.' }];
      if (typeof p === 'string') return p.replace('§', () => e.k === 'lim' ? e.tq + '=' + e.ta : e.ta);
      if (p.t) return p;
      const L = (p.e || p.i).map((m, i) => m === null ? (i || p.l ? fini : e.b ? '$' + e.tq : e.q) : typeof m === 'string' ? m.replace('¤', e.o) : m), k = p.e ? 'e' : 'i';
      return { ...p, [k]: L.filter((m, i) => !i || membre(m) !== membre(L[i - 1])) };
    });
  }
  const membre = m => typeof m !== 'string' ? tx(m) : m[0] === '$' ? m.slice(1) : m.split(' ou ').map(rel).join('\\ \\text{ ou }\\ ');
  function ligne(p, etroit) { // une suite d'égalités ou d'équivalences en TeX, signes alignés ; etroit : le premier membre seul sur sa ligne
    if (p.t) return p.t;
    const L = (p.e || p.i).map(membre), al = R => `\\begin{aligned}${R.map((m, i) => m + (i < R.length - 1 ? `\\\\[${/dfrac|int_/.test(m + R[i + 1]) ? 9 : 1}pt] ` : '')).join('')}\\end{aligned}`;
    if (p.i) return al(L.map((m, i) => (i ? '\\iff{}&' : '&') + '{' + m + '}'));
    if (p.l) L.unshift(p.l);
    if (etroit && !p.u) return al(L.map((m, i) => (i ? '&=' : '&') + m));
    return p.u || L.length < 3 ? L.join('=') : al(L.slice(1).map((m, i) => (i ? '' : L[0]) + '&=' + m));
  }
  // Corrigé en HTML ; K(tex, seul) compose une formule
  const corrige = (e, K) => e.et.map(p => typeof p === 'string' ? `<p class="ph">${p.replace(/\$([^$]+)\$([.,;]?)/g, (m, t, f) => t.length >= 24 ? K(t + f, false) : `<span class="nb">${K(t, false)}${f}</span>`).replace(/ :/g, '\u00a0:')}</p>` : long(p) ? `<div class="m lar">${K(ligne(p), true)}</div><div class="m etr">${K(ligne(p, true), true)}</div>` : `<div class="m${p.tab ? ' tsi' : ''}">${K(ligne(p), true)}</div>`).join('');
  const lg = m => m.replace(/\\rule(\[.*?\])?\{.*?\}\{.*?\}|\\(left|right|dfrac|mathrm|sqrt|displaystyle|,)|[{}^_ ]/g, '').replace(/\\[a-z]+/g, 'aa').length;
  const long = p => !!p.e && !p.u && lg(p.l || membre(p.e[0])) + Math.max(...p.e.slice(p.l ? 0 : 1).map(m => lg(membre(m)))) > 21; // trop large pour un téléphone

  /* ---------- Vérification ---------- */
  const PTS = [.37, .83, 1.3, 2.11, 3.7];
  const near = (a, b) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
  function same(a, b) { let ok = 0; for (const x of PTS) { const u = ev(a, x), v = ev(b, x); if (isFinite(u) && isFinite(v)) { if (!near(u, v)) return false; ok++; } else if (isFinite(u) !== isFinite(v)) return false; } return ok > 2; }
  const termes = n => n.t === '+' || n.t === '-' ? termes(n.a) + termes(n.b) : n.t === 'neg' ? termes(n.a) : 1;
  const nonDev = n => !n || typeof n !== 'object' ? false : (n.t === '*' && (sum(n.a) || sum(n.b))) || (n.t === '^' && sum(n.a)) || (n.t === '^' ? false : nonDev(n.a) || nonDev(n.b));
  const facteurs = n => n.t === '*' ? [...facteurs(n.a), ...facteurs(n.b)] : n.t === 'neg' ? facteurs(n.a) : n.t === '^' && n.a.t !== 'e' && n.b.t === 'n' ? facteurs(n.a) : [n];
  const affine = n => near(ev(n, 1) - ev(n, 0), ev(n, 2) - ev(n, 1)) && near(ev(n, 5) - ev(n, 4), ev(n, 1) - ev(n, 0));
  const entier = n => n.t === 'n' && Number.isInteger(n.v) || (n.t === 'neg' && entier(n.a));
  function forme(e, n) {
    if (e.f === 'dev') { if (nonDev(n)) return 'C’est égal, mais il reste un produit à développer.'; if (termes(n) > termes(parse(e.a))) return 'C’est égal, mais il faut encore réduire.'; }
    if (e.f === 'fac') { const F = facteurs(n); if (n.t === '+' || n.t === '-') return 'C’est égal, mais ce n’est pas un produit.'; if (F.some(f => has(f, 'x') && (has(f, 'e') ? f.t !== '^' : !affine(f)))) return 'C’est égal, mais on peut factoriser davantage.'; }
    if (e.f === 'frac') { const m = n.t === 'neg' ? n.a : n; if (!(entier(m) || (m.t === '/' && entier(m.a) && entier(m.b) && gcd(ev(m.a), ev(m.b)) === 1 && ev(m.b) !== 1))) return 'La valeur est bonne : écrivez-la sous forme de fraction irréductible.'; }
    if (e.f === 'ln') { const p = ev(parse(e.a.replace(/^.*?ln/, ''))); let c = 0, ok = true; (function w(m) { if (!m || typeof m !== 'object') return; if (m.t === 'ln') { c++; ok = ok && near(ev(m.a), p); return; } w(m.a); w(m.b); })(n); if (c !== 1 || !ok) return 'La valeur est bonne, mais ce n’est pas la forme demandée.'; }
    if (e.f === 'rac') { let c = 0; const v = parse(e.a), b = (function w(m) { return !m || typeof m !== 'object' ? 0 : m.t === 'sqrt' ? m.a.v : w(m.a) || w(m.b); })(v); let ok = true; (function w(m) { if (!m || typeof m !== 'object') return; if (m.t === 'sqrt') { c++; ok = ok && m.a.v === b; } w(m.a); w(m.b); })(n); if (c !== 1 || !ok || n.t === '+' || n.t === '-') return 'La valeur est bonne, mais ce n’est pas la forme demandée.'; }
    if (e.f === 'rac2') { let c = 0; (function w(m) { if (!m || typeof m !== 'object') return; if (m.t === 'sqrt') c++; w(m.a); w(m.b); })(n); if (c !== 1 || termes(n) > 2 || nonDev(n)) return 'C’est égal, mais il faut encore réduire.'; }
    if (e.f === 'den' && (function w(m) { return !!m && typeof m === 'object' && ((m.t === '/' || m.t === ':') && has(m.b, 'sqrt') || w(m.a) || w(m.b)); })(n)) return 'C’est égal, mais il reste une racine carrée au dénominateur.';
    if (e.f === 'ex1' && !(n.t === '^' && n.a.t === 'e' && !has(n.b, 'e'))) return 'C’est égal : écrivez-le avec une seule exponentielle.';
    if (e.f === 'lnx') { let c = 0, ok = true; (function w(m) { if (!m || typeof m !== 'object') return; if (m.t === 'ln') { c++; ok = ok && m.a.t === 'x'; } w(m.a); w(m.b); })(n); if (c !== 1 || !ok) return 'C’est égal, mais il ne doit rester qu’un seul ln(x).'; }
    if (e.f === 'exp' && !(n.t === '^' && n.a.t === 'e' && entier(n.b)) && !(n.t === '/' && n.a.t === 'n' && n.b.t === '^' && n.b.a.t === 'e')) return 'La valeur est bonne : écrivez-la avec une seule exponentielle.';
  }
  function check(e, txt) { // renvoie {ok, msg}
    if (!txt.trim()) return { ok: null, msg: 'Écrivez d’abord votre réponse.' };
    try {
      if (e.k === 'set') {
        let s = txt.trim().replace(/^S\s*=\s*/i, '').replace(/[{}]/g, '');
        const vide = /^(aucune.*|vide|∅|pas de solution|)$/i.test(s.trim());
        const L = vide ? [] : s.split(/;|\bou\b|\bet\b/).map(u => ev(parse(u.replace(/^\s*x\s*=\s*/i, ''))));
        if (L.some(v => !isFinite(v))) return { ok: null, msg: 'Je n’arrive pas à lire cette réponse.' };
        const A = e.a.map(u => ev(parse(u))), U = L.filter((v, i) => L.findIndex(w => near(v, w)) === i);
        const bons = U.filter(v => A.some(w => near(v, w))).length;
        if (bons === A.length && U.length === A.length) return { ok: true };
        if (bons && bons === U.length) return { ok: false, msg: 'C’est juste, mais il manque une solution.' };
        if (bons) return { ok: false, msg: 'Une partie est juste, mais une valeur est à revoir.' };
        return { ok: false, msg: A.length ? 'Ce n’est pas ça. Remplacez x par votre valeur pour vérifier.' : 'Ce n’est pas ça. Regardez le signe du discriminant.' };
      }
      if (e.k === 'lim') {
        const v = lval(txt), a = lval(e.a); if (Number.isNaN(v)) return { ok: null, msg: 'Je n’arrive pas à lire cette réponse.' };
        if (v === a || near(v, a)) return { ok: true };
        return { ok: false, msg: v === -a && !isFinite(v) ? 'Infinie, oui, mais vérifiez le signe.' : 'Ce n’est pas ça. Cherchez le terme qui l’emporte.' };
      }
      if (e.k === 'int') {
        const U = inter(txt), A = inter(e.a), bords = U.length === A.length && U.every((u, i) => (u[1] === A[i][1] || near(u[1], A[i][1])) && (u[2] === A[i][2] || near(u[2], A[i][2])));
        if (!bords) return { ok: false, msg: 'Ce n’est pas ça. Reprenez le tableau de signes.' };
        if (U.every((u, i) => u[0] === A[i][0] && u[3] === A[i][3])) return { ok: true };
        return { ok: false, msg: 'Les bornes sont bonnes, mais un crochet est à revoir.' };
      }
      if (e.f === 'prim') { // une primitive est définie à une constante près
        const n = parse(txt.replace(/^\s*F\s*\(x\)\s*=\s*/i, '').replace(/\+\s*[ck]\s*$/i, '')), A = parse(e.a), d = [-2.3, -1.1, -.6, -.2, .15, ...PTS].map(x => [ev(n, x), ev(A, x)]).filter(p => p.every(isFinite));
        return d.length > 2 && d.every((p, i) => !i || Math.abs(p[0] - d[i - 1][0] - p[1] + d[i - 1][1]) <= 1e-9 * Math.max(1e-3, ...p.map(Math.abs), ...d[i - 1].map(Math.abs))) ? { ok: true } : { ok: false, msg: 'Ce n’est pas ça. Dérivez votre réponse : vous devez retrouver f(x).' };
      }
      if (e.f === 'val') { const v = ev(parse(txt), NaN), a = ev(parse(e.a)); if (near(v, a)) return { ok: true }; return { ok: false, msg: v && near(v, -a) ? 'Presque : c’est l’opposé. Vérifiez l’ordre des bornes.' : 'Ce n’est pas ça. Vérifiez votre primitive, puis la valeur en chaque borne.' }; }
      const n = parse(txt.replace(/^\s*f\s*['’]\s*\(x\)\s*=\s*/, ''));
      if (!same(n, parse(e.a))) return { ok: false, msg: 'Ce n’est pas égal. Vérifiez les signes, puis testez avec x = 1.' };
      const m = forme(e, n); return m ? { ok: false, msg: m, presque: true } : { ok: true };
    } catch { return { ok: null, msg: 'Je n’arrive pas à lire cette réponse. Vérifiez les parenthèses.' }; }
  }
  // Consigne d'un calcul, avec tout ce qui est mathématique entre $…$
  const consigne = c => c.replace('ℝ', '$\\mathbb{R}$').replace(/ln\((\w)\)/, '$$\\ln($1)$$').replace(/x > 0/, '$$x>0$$').replace(/a√(\d)/, '$$a\\sqrt{$1}$$').replace(/ de f(?=[ .])/, ' de $$f$$').replace(/\]0 ; \+∞\[/, '$$]0\\,;+\\infty[$$').replace(/\[([−\d]+) ; ([−\d]+)\]/, (m, a, b) => `$[${a}\\,;${b}]$`.replace(/−/g, '-'));
  function latex(L, titre) {
    let c = '', o = `% ${titre}\n\\begin{enumerate}\n`, s = '% Corrigé\n\\begin{enumerate}\n';
    const cs = [...new Set(L.map(e => e.c))], C = consigne;
    for (const e of L) { o += `  \\item ${cs.length > 1 ? C(e.c) + ' ' : ''}$${e.tq}$\n`; s += `  \\item $${e.ta}$\n`; }
    return (cs.length === 1 ? C(cs[0]) + '\n' : '') + o + '\\end{enumerate}\n\n' + s + '\\end{enumerate}\n';
  }
  return { themes, planche, check, latex, consigne, corrige, ligne, T: s => tx(parse(s)), rel, limq, parse, ev, near, lval };
})();
if (typeof module !== 'undefined') module.exports = Calcul;
