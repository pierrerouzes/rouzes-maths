// Moteur du générateur : lecture des expressions, écriture en TeX, tirage des exercices, vérification des réponses.
const Calcul = (() => {
  /* ---------- Lecture d'une expression ---------- */
  function parse(txt) {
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
        if (s[i] === '*' || s[i] === '/' || s[i] === ':') { const t = s[i++]; a = { t, a, b: signed() }; }
        else if (/[0-9xe(lsc]/.test(s[i])) a = { t: '*', a, b: power() };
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
      case 'neg': return -ev(n.a, x); case 'ln': return Math.log(ev(n.a, x)); case 'sqrt': return Math.sqrt(ev(n.a, x)); case 'sin': return Math.sin(ev(n.a, x)); case 'cos': return Math.cos(ev(n.a, x));
      case '+': return ev(n.a, x) + ev(n.b, x); case '-': return ev(n.a, x) - ev(n.b, x);
      case '*': return ev(n.a, x) * ev(n.b, x); case '/': case ':': return ev(n.a, x) / ev(n.b, x);
      case '^': return Math.pow(ev(n.a, x), ev(n.b, x));
    }
  }
  const has = (n, t) => !!n && typeof n === 'object' && (n.t === t || has(n.a, t) || has(n.b, t));
  const sum = n => n.t === '+' || n.t === '-' || n.t === 'neg';

  /* ---------- Écriture en TeX ---------- */
  function tx(n) {
    const par = a => `\\left(${tx(a)}\\right)`;
    switch (n.t) {
      case 'n': return String(n.v).replace('.', '{,}'); case 'x': return 'x'; case 'e': return '\\mathrm{e}';
      case 'neg': return '-' + (sum(n.a) ? par(n.a) : tx(n.a));
      case 'ln': return n.a.t === 'n' || n.a.t === 'x' ? `\\ln(${tx(n.a)})` : `\\ln${par(n.a)}`;
      case 'sqrt': return `\\sqrt{${tx(n.a)}}`; case 'sin': case 'cos': return n.a.t === 'x' ? `\\${n.t}(x)` : `\\${n.t}${par(n.a)}`;
      case '+': return tx(n.a) + '+' + (n.b.t === 'neg' ? par(n.b) : tx(n.b));
      case '-': return tx(n.a) + '-' + (sum(n.b) ? par(n.b) : tx(n.b));
      case '*': {
        const a = sum(n.a) ? par(n.a) : tx(n.a), b = sum(n.b) ? par(n.b) : tx(n.b);
        const x = /^\d/.test(b) || n.b.t === '/' || (n.a.t === '^' && n.a.a.t === 'e' && n.b.t === '^' && n.b.a.t === 'e');
        return a + (x ? '\\times ' : ['ln', 'sin', 'cos'].includes(n.b.t) ? '\\,' : '') + b;
      }
      case '/': return `\\dfrac{${tx(n.a)}}{${tx(n.b)}}`;
      case ':': return (sum(n.a) ? par(n.a) : tx(n.a)) + '\\div ' + (sum(n.b) ? par(n.b) : tx(n.b));
      case '^': if (n.a.t === 'e') return n.b.t === 'n' && n.b.v === 1 ? tx(n.a) : `\\mathrm{e}^{${tx(n.b).replace(/dfrac/g, 'frac')}}`; return (n.a.t === 'x' || n.a.t === 'e' || n.a.t === 'n' ? tx(n.a) : par(n.a)) + `^{${tx(n.b)}}`;
    }
  }
  const T = s => tx(parse(s));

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
  const RE = '\\mathbb{R}', inf = '\\infty';
  const I = (l, a, b, r) => `\\left${l}${a}\\,;\\,${b}\\right${r}`;
  const SS = a => a.length ? `S=\\left\\{${[...a].sort((u, v) => ev(parse(u)) - ev(parse(v))).map(T).join('\\,;\\,')}\\right\\}` : 'S=\\varnothing';

  /* ---------- Les exercices ----------
     Chaque modèle renvoie q (énoncé), a (réponse) et et (étapes du corrigé). */
  const themes = {
    dev: { nom: 'Développer', c: 'Développer et réduire.', ex: '(2x-3)^2-(x+1)(x-4)', niv: ['Distributivité', 'Identités remarquables', 'Expressions composées'],
      g: {
        1: [r => { const k = r.i(2, 7), a = r.i(1, 5), b = r.z(9), m = r.i(2, 6), c = r.i(1, 5), d = r.z(9); if (k * a === m * c) return; return { q: `${k}(${P(a, b)})-${m}(${P(c, d)})`, a: P(k * a - m * c, k * b - m * d), et: [T(P(k * a, k * b) + P(-m * c, -m * d))] }; },
          r => { const a = r.i(1, 5), b = r.z(8), c = r.i(1, 5), d = r.z(8); return { q: `(${P(a, b)})(${P(c, d)})`, a: P(a * c, a * d + b * c, b * d), et: [T(P(a * c, a * d, 0) + (b * c < 0 ? '' : '+') + P(b * c, b * d))] }; }],
        2: [r => { const a = r.i(2, 7), b = r.z(9); return { q: `(${P(a, b)})^2`, a: P(a * a, 2 * a * b, b * b), et: [`(${a}x)^2${b < 0 ? '-' : '+'}2\\times ${a}x\\times ${Math.abs(b)}+${Math.abs(b)}^2`] }; },
          r => { const a = r.i(2, 9), b = r.i(1, 9); return { q: `(${P(a, -b)})(${P(a, b)})`, a: P(a * a, 0, -b * b), et: [`(${a}x)^2-${b}^2`] }; },
          r => { const a = r.i(1, 4), b = r.z(5), c = r.i(1, 4), d = r.z(5), e = r.z(6); return { q: `(${P(a, b)})(${P(c, d, e)})`, a: P(a * c, a * d + b * c, a * e + b * d, b * e), et: [T(P(a * c, a * d, a * e, 0) + (b * c < 0 ? '' : '+') + P(b * c, b * d, b * e))] }; }],
        3: [r => { const a = r.i(2, 5), b = r.z(6), c = r.i(1, 4), d = r.z(6), e = r.i(1, 4), f = r.z(6); return { q: `(${P(a, b)})^2-(${P(c, d)})(${P(e, f)})`, a: P(a * a - c * e, 2 * a * b - c * f - d * e, b * b - d * f), et: [`${T(P(a * a, 2 * a * b, b * b))}-\\left(${T(P(c * e, c * f + d * e, d * f))}\\right)`] }; },
          r => { const a = r.i(1, 3), b = r.z(4); return { q: `(${P(a, b)})^3`, a: P(a ** 3, 3 * a * a * b, 3 * a * b * b, b ** 3), et: [`\\left(${T(P(a, b))}\\right)\\left(${T(P(a * a, 2 * a * b, b * b))}\\right)`] }; },
          r => { const a = r.z(6), b = r.z(6), s = a + b; return { q: `(e^x${sg(a)})(e^x${sg(b)})`, a: `e^(2x)${s ? (s < 0 ? '-' : '+') + (Math.abs(s) === 1 ? '' : Math.abs(s)) + 'e^x' : ''}${sg(a * b)}`, et: ['\\text{On utilise }\\mathrm{e}^{x}\\times\\mathrm{e}^{x}=\\mathrm{e}^{2x}.'] }; }],
      }, k: 'expr', f: 'dev' },
    fac: { nom: 'Factoriser', c: 'Factoriser au maximum.', ex: '(2x+1)^2-9', niv: ['Facteur commun, identités', 'Facteur commun caché', 'Trinômes, exponentielle'],
      g: {
        1: [r => { const g = r.i(2, 7), p = r.i(1, 5), q = r.z(7); if (gcd(p, q) > 1) return; return { q: P(g * p, g * q, 0), a: `${g}x(${P(p, q)})`, et: [`${g}x\\text{ est un facteur commun.}`] }; },
          r => { const a = r.i(1, 8), b = r.i(1, 9); if (gcd(a, b) > 1) return; return { q: P(a * a, 0, -b * b), a: `(${P(a, -b)})(${P(a, b)})`, et: [`${a > 1 ? `(${a}x)^2` : 'x^2'}-${b}^2`] }; },
          r => { const a = r.i(1, 6), b = r.z(7); if (gcd(a, b) > 1) return; return { q: P(a * a, 2 * a * b, b * b), a: `(${P(a, b)})^2`, et: [`${a > 1 ? `(${a}x)^2` : 'x^2'}${b < 0 ? '-' : '+'}2\\times ${a > 1 ? a : ''}x\\times ${Math.abs(b)}+${Math.abs(b)}^2`] }; }],
        2: [r => { const a = r.i(1, 5), b = r.z(7), c = r.i(1, 5), d = r.z(7), e = r.i(1, 5), f = r.z(7), m = r.b(); const u = m ? c + e : c - e, v = m ? d + f : d - f; if (!u || !v || gcd(u, v) > 1 || gcd(a, b) > 1) return; return { q: `(${P(a, b)})(${P(c, d)})${m ? '+' : '-'}(${P(a, b)})(${P(e, f)})`, a: `(${P(a, b)})(${P(u, v)})`, et: [`\\left(${T(P(a, b))}\\right)\\left[(${T(P(c, d))})${m ? '+' : '-'}(${T(P(e, f))})\\right]`] }; },
          r => { const a = r.i(1, 5), b = r.z(8), c = r.i(2, 9); if (Math.abs(b) === c || gcd(a, b - c) > 1 || gcd(a, b + c) > 1) return; return { q: `(${P(a, b)})^2-${c * c}`, a: `(${P(a, b - c)})(${P(a, b + c)})`, et: [`\\left(${T(P(a, b))}\\right)^2-${c}^2=\\left(${T(P(a, b))}-${c}\\right)\\left(${T(P(a, b))}+${c}\\right)`] }; }],
        3: [r => { const a = r.p([1, 1, 2, 3, -1, -2]), x = r.z(6), y = r.z(6); if (x >= y || x + y === 0) return; const D = (a * (x - y)) ** 2; return { q: P(a, -a * (x + y), a * x * y), a: `${a === 1 ? '' : a === -1 ? '-' : a}(${P(1, -x)})(${P(1, -y)})`, et: [`\\Delta=${D}\\text{, racines }${x}\\text{ et }${y}`] }; },
          r => { const a = r.i(1, 5), b = r.z(7), c = r.i(1, 5), d = r.z(7); if (!(b + d) || gcd(a + c, b + d) > 1) return; return { q: `(${P(a, b)})e^x+(${P(c, d)})e^x`, a: `(${P(a + c, b + d)})e^x`, et: ['\\mathrm{e}^{x}\\text{ est un facteur commun.}'] }; },
          r => { const b = r.z(8); return { q: `x^2e^x${b < 0 ? '-' : '+'}${Math.abs(b) === 1 ? '' : Math.abs(b)}xe^x`, a: `x(${P(1, b)})e^x`, et: ['x\\,\\mathrm{e}^{x}\\text{ est un facteur commun.}'] }; },
          r => { const x = r.z(5), y = r.z(5); if (x >= y || x + y === 0) return; return { q: P(1, -x - y, x * y, 0), a: `x(${P(1, -x)})(${P(1, -y)})`, et: [`x\\left(${T(P(1, -x - y, x * y))}\\right)\\text{, trinôme de racines }${x}\\text{ et }${y}`] }; }],
      }, k: 'expr', f: 'fac' },
    equ: { nom: 'Équations', c: 'Résoudre dans ℝ.', ex: 'e^(2x)-5e^x+6=0', niv: ['Premier degré', 'Produit nul, second degré', 'Exponentielle, ln, quotients'],
      g: {
        1: [r => { const a = r.i(2, 9), b = r.z(9), c = r.z(8), d = r.z(9); if (a === c || b === d) return; return { q: `${P(a, b)}=${P(c, d)}`, a: [fr(d - b, a - c)], et: [T(P(a - c, 0)) + '=' + (d - b)] }; },
          r => { const a = r.i(2, 6), b = r.z(6), c = r.i(2, 6), d = r.z(6); if (a === c || a * b === c * d) return; return { q: `${a}(${P(1, b)})=${c}(${P(1, d)})`, a: [fr(c * d - a * b, a - c)], et: [`${T(P(a, a * b))}=${T(P(c, c * d))}`, `${T(P(a - c, 0))}=${c * d - a * b}`] }; },
          r => { const a = r.i(2, 7), b = r.z(8), c = r.z(8); if (b === c) return; return { q: `x/${a}${sg(b)}=${c}`, a: [fr((c - b) * a, 1)], et: [`\\dfrac{x}{${a}}=${c - b}`] }; }],
        2: [r => { const a = r.i(2, 6), b = r.z(7), c = r.i(1, 5), d = r.z(7); if (a * d === b * c) return; return { q: `(${P(a, b)})(${P(c, d)})=0`, a: [fr(-b, a), fr(-d, c)], et: [`${T(P(a, b))}=0\\text{ ou }${T(P(c, d))}=0`] }; },
          r => { const a = r.p([1, 1, 2, 3, -1]), x = r.z(7), y = r.z(7); if (x >= y || x + y === 0) return; return { q: `${P(a, -a * (x + y), a * x * y)}=0`, a: ['' + x, '' + y], et: [`\\Delta=${(a * (x - y)) ** 2}>0`] }; },
          r => { const a = r.i(1, 3), b = r.z(5), c = r.i(1, 7), D = b * b - 4 * a * c; if (D >= 0) return; return { q: `${P(a, b, c)}=0`, a: [], et: [`\\Delta=${D}<0`] }; },
          r => { const a = r.i(1, 5), b = r.z(8); return { q: `${P(a, 0, 0)}=${P(b, 0)}`, a: ['0', fr(b, a)], et: [`x\\left(${T(P(a, -b))}\\right)=0`] }; }],
        3: [r => { const p = r.i(2, 7), q = r.z(7); if (p === q || q === 1 || p + q === 0) return; const s = p + q, L = q > 0 ? [Math.min(p, q), Math.max(p, q)] : [p]; return { q: `e^(2x)${s < 0 ? '+' : '-'}${Math.abs(s) === 1 ? '' : Math.abs(s)}e^x${sg(p * q)}=0`, a: L.map(n => `ln(${n})`), et: [`\\text{On pose }X=\\mathrm{e}^{x}:\\ ${T(P(1, -s, p * q)).replace(/x/g, 'X')}=0`, `X=${p}\\text{ ou }X=${q}${q < 0 ? '\\text{, or }\\mathrm{e}^{x}>0' : ''}`] }; },
          r => { const a = r.i(2, 6), b = r.z(8), c = r.i(1, 9); if (b === c) return; return { q: `ln(${P(a, b)})=ln(${c})`, a: [fr(c - b, a)], et: [`\\text{Pour }${T(P(a, b))}>0:\\ ${T(P(a, b))}=${c}`] }; },
          r => { const a = r.i(2, 6), b = r.z(8); return { q: `e^(${P(a, b)})=1`, a: [fr(-b, a)], et: [`\\mathrm{e}^{${T(P(a, b))}}=\\mathrm{e}^{0}\\iff ${T(P(a, b))}=0`] }; },
          r => { const a = r.i(1, 6), b = r.z(7), c = r.z(6), k = r.i(2, 6); if (a === k || a * c + b === 0 || b === -k * c) return; return { q: `(${P(a, b)})/(${P(1, -c)})=${k}`, a: [fr(-k * c - b, a - k)], et: [`\\text{Pour }x\\neq ${c}:\\ ${T(P(a, b))}=${T(P(k, -k * c))}`] }; }],
      }, k: 'set' },
    ine: { nom: 'Inéquations', c: 'Résoudre dans ℝ.', ex: '(2x-1)/(x+3)>=0', niv: ['Premier degré', 'Second degré', 'Quotients, exponentielle, ln'],
      g: {
        1: [r => { const a = r.z(7), b = r.z(9), c = r.z(7), d = r.z(9), k = a - c, o = r.p(['<', '>', '<=', '>=']); if (!k || b === d) return; const s = T(fr(d - b, k)), less = (o[0] === '<') === (k > 0), eq = o.length > 1; return { q: `${P(a, b)}${o}${P(c, d)}`, o, L: [P(a, b), P(c, d)], s: less ? 'S=' + I(']', '-' + inf, s, eq ? ']' : '[') : 'S=' + I(eq ? '[' : ']', s, '+' + inf, '['), et: [`${T(P(k, 0))}${op[o]}${d - b}`].concat(k < 0 ? [`\\text{On divise par }${k}<0\\text{ : le sens change.}`] : []), t: [[(d - b) / k, less ? -1 : 1]] }; }],
        2: [r => { const a = r.p([1, 1, 2, -1, -2]), x = r.z(6), y = r.z(6), o = r.p(['<', '>', '<=', '>=']); if (x >= y || x + y === 0) return; const out = (o[0] === '>') === (a > 0), eq = o.length > 1; return { q: '', o, L: [P(a, -a * (x + y), a * x * y), '0'], s: 'S=' + (out ? I(']', '-' + inf, x, eq ? ']' : '[') + '\\cup' + I(eq ? '[' : ']', y, '+' + inf, '[') : I(eq ? '[' : ']', x, y, eq ? ']' : '[')), et: [`\\Delta=${(a * (x - y)) ** 2}\\text{, racines }${x}\\text{ et }${y}`, `\\text{Le trinôme est du signe de }a=${a}\\text{ à l'extérieur des racines.}`], t: [[x, out ? -1 : 1], [y, out ? 1 : -1]] }; }],
        3: [r => { const a = r.i(1, 4), b = r.z(7), c = r.i(1, 3), d = r.z(7), o = r.p(['<=', '>=']); if (a * d === b * c) return; const z = -b / a, w = -d / c, Z = T(fr(-b, a)), W = T(fr(-d, c)), out = o === '>='; const lo = z < w; const s = out ? I(']', '-' + inf, lo ? Z : W, lo ? ']' : '[') + '\\cup' + I(lo ? ']' : '[', lo ? W : Z, '+' + inf, '[') : lo ? I('[', Z, W, '[') : I(']', W, Z, ']'); return { o, L: [`(${P(a, b)})/(${P(c, d)})`, '0'], s: 'S=' + s, et: [`\\text{Numérateur nul en }${Z}\\text{, valeur interdite }${W}\\text{.}`, '\\text{On conclut avec un tableau de signes.}'], t: [[Math.min(z, w), out ? -1 : 1], [Math.max(z, w), out ? 1 : -1]] }; },
          r => { const a = r.z(5), b = r.z(8), o = r.p(['<', '>']); const less = (o === '<') === (a > 0), s = T(fr(-b, a)); return { o, L: [`e^(${P(a, b)})`, '1'], s: 'S=' + (less ? I(']', '-' + inf, s, '[') : I(']', s, '+' + inf, '[')), et: [`${T(P(a, b))}${op[o]}0`].concat(a < 0 ? [`\\text{On divise par }${a}<0\\text{ : le sens change.}`] : []), t: [[-b / a, less ? -1 : 1]] }; },
          r => { const b = r.z(8), c = r.i(1, 9), o = r.p(['<=', '>=']); return { o, L: [`ln(${P(1, b)})`, `ln(${c})`], s: 'S=' + (o === '<=' ? I(']', -b, c - b, ']') : I('[', c - b, '+' + inf, '[')), et: [`\\text{Il faut }${T(P(1, b))}>0\\text{, soit }x>${-b}\\text{.}`, `${T(P(1, b))}${op[o]}${c}`], t: [[c - b, o === '<=' ? -1 : 1]] }; }],
      }, k: 'int' },
    num: { nom: 'Fractions, ln, exp', c: 'Calculer.', ex: '3ln(8)-ln(4)', niv: ['Sommes de fractions', 'Calculs enchaînés', 'Propriétés de ln et de exp'],
      g: {
        1: [r => { const a = r.i(1, 9), b = r.i(2, 9), c = r.i(1, 9), d = r.i(2, 9), m = r.b(); if (gcd(a, b) > 1 || gcd(c, d) > 1 || b === d) return; const D = b * d / gcd(b, d), u = a * D / b, v = c * D / d; return { q: `${a}/${b}${m ? '+' : '-'}${c}/${d}`, a: fr(m ? u + v : u - v, D), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [`\\dfrac{${u}}{${D}}${m ? '+' : '-'}\\dfrac{${v}}{${D}}`] }; }],
        2: [r => { const a = r.i(1, 9), b = r.i(2, 7), c = r.i(1, 9), d = r.i(2, 7), e = r.i(1, 9), f = r.i(2, 9); if (gcd(a, b) > 1 || gcd(c, d) > 1 || gcd(e, f) > 1 || b === d || a * d === b * c) return; const n = a * d - b * c, D = b * d; return { q: `(${a}/${b}-${c}/${d}):(${e}/${f})`, a: fr(n * f, D * e), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [`${T(fr(n, D))}\\times\\dfrac{${f}}{${e}}`] }; },
          r => { const a = r.i(1, 9), b = r.i(2, 7), c = r.i(1, 9), d = r.i(2, 7), e = r.i(1, 9), f = r.i(2, 7); if (gcd(a, b) > 1 || gcd(c, d) > 1 || gcd(e, f) > 1) return; return { q: `${a}/${b}-(${c}/${d})*(${e}/${f})`, a: fr(a * d * f - b * c * e, b * d * f), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [`\\text{La multiplication d'abord : }${T(`${a}/${b}-${fr(c * e, d * f)}`)}`] }; }],
        3: [r => { const p = r.p([2, 2, 3, 5]), M = p === 2 ? 5 : 3, m = r.i(2, M), n = r.i(1, M), k = r.i(2, 4), s = r.b() ? 1 : -1, t = k * m + s * n; if (m === n || !t) return; return { q: `${k}ln(${p ** m})${s > 0 ? '+' : '-'}ln(${p ** n})`, a: t === 1 ? `ln(${p})` : `${t}ln(${p})`, f: 'ln', c: `Écrire en fonction de ln(${p}).`, et: [`${k}\\ln(${p}^{${m}})${s > 0 ? '+' : '-'}\\ln(${p}^{${n}})=${k * m}\\ln(${p})${s > 0 ? '+' : '-'}${n > 1 ? n : ''}\\ln(${p})`] }; },
          r => { const a = r.i(2, 7), b = r.z(6), c = r.z(5), n = a + b - c; if (!n || n === 1) return; return { q: `(e^${a}*e^(${b}))/e^(${c})`, a: `e^(${n})`, f: 'exp', c: 'Écrire avec une seule exponentielle.', et: [`\\mathrm{e}^{${a}${sg(b)}${sg(-c)}}`] }; },
          r => { const a = r.p([-4, -3, -2, 2, 3, 4]), b = r.i(2, 4), c = r.z(6), n = a * b + c; if (!n || n === 1) return; return { q: `(e^(${a}))^${b}*e^(${c})`, a: `e^(${n})`, f: 'exp', c: 'Écrire avec une seule exponentielle.', et: [`\\mathrm{e}^{${a * b}}\\times\\mathrm{e}^{${c}}`] }; }],
      }, k: 'expr' },
    der: { nom: 'Dériver', c: 'Calculer la dérivée de f.', ex: '(x^2+1)e^(3x)', niv: ['Fonctions usuelles', 'Produits et composées', 'Quotients, produits, ln'],
      g: {
        1: [r => { const a = r.z(5), b = r.z(6), c = r.z(9), d = r.z(9); return { q: P(a, b, c, d), a: P(3 * a, 2 * b, c), et: ["\\text{On dérive terme à terme, avec }(x^n)'=nx^{n-1}."] }; },
          r => { const a = r.i(2, 9), b = r.z(6); return { q: `${P(b, 0, 0)}+${a}/x`, a: `${P(2 * b, 0)}-${a}/x^2`, et: ["\\left(\\dfrac{1}{x}\\right)'=-\\dfrac{1}{x^2}"] }; },
          r => { const a = r.i(1, 5) * 2, b = r.z(8); return { q: `${a}sqrt(x)${b < 0 ? '' : '+'}${P(b, 0)}`, a: `${a / 2}/sqrt(x)${sg(b)}`, et: ["\\left(\\sqrt{x}\\right)'=\\dfrac{1}{2\\sqrt{x}}"] }; }],
        2: [r => { const a = r.z(6), b = r.z(8); return { q: `(${P(a, b)})e^x`, a: a + b ? `(${P(a, a + b)})e^x` : `${P(a, 0)}e^x`, et: ["(uv)'=u'v+uv'", `${a}\\,\\mathrm{e}^{x}+(${T(P(a, b))})\\,\\mathrm{e}^{x}`] }; },
          r => { const a = r.z(7), b = r.z(8); return { q: `e^(${P(a, b)})`, a: `${a === 1 ? '' : a === -1 ? '-' : a}e^(${P(a, b)})`, et: ["\\left(\\mathrm{e}^{u}\\right)'=u'\\,\\mathrm{e}^{u}"] }; },
          r => { const a = r.i(1, 5), b = r.i(1, 9); return { q: `ln(${P(a, 0, b)})`, a: `(${2 * a}x)/(${P(a, 0, b)})`, et: ["\\left(\\ln u\\right)'=\\dfrac{u'}{u}"] }; },
          r => { const a = r.i(2, 5), b = r.z(6), n = r.i(3, 5); return { q: `(${P(a, b)})^${n}`, a: `${a * n}(${P(a, b)})^${n - 1}`, et: ["\\left(u^n\\right)'=n\\,u'\\,u^{n-1}"] }; }],
        3: [r => { const a = r.i(1, 6), b = r.z(7), c = r.i(1, 5), d = r.i(1, 7), D = a * d - b * c; if (!D) return; return { q: `(${P(a, b)})/(${P(c, d)})`, a: `${D < 0 ? '-' : ''}${Math.abs(D)}/(${P(c, d)})^2`, et: ["\\left(\\dfrac{u}{v}\\right)'=\\dfrac{u'v-uv'}{v^2}", `\\dfrac{${a}(${T(P(c, d))})-${c}(${T(P(a, b))})}{(${T(P(c, d))})^2}`] }; },
          r => { const a = r.i(1, 4), b = r.z(6), k = r.p([-3, -2, -1, 2, 3]); return { q: `(${P(a, 0, b)})e^(${P(k, 0)})`, a: `(${P(a * k, 2 * a, b * k)})e^(${P(k, 0)})`, et: ["(uv)'=u'v+uv'", `${2 * a}x\\,\\mathrm{e}^{${T(P(k, 0))}}+(${T(P(a, 0, b))})\\times(${k})\\,\\mathrm{e}^{${T(P(k, 0))}}`] }; },
          r => { const a = r.i(1, 6), b = r.z(7), s = a + b; return { q: `${P(a, 0)}ln(x)${b < 0 ? '' : '+'}${P(b, 0)}`, a: `${a === 1 ? '' : a}ln(x)${s ? sg(s) : ''}`, et: [`${a}\\ln(x)+${T(P(a, 0))}\\times\\dfrac{1}{x}${sg(b)}`] }; }],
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
      r => { const a = r.i(1, 4), b = r.z(5), c = r.i(1, 4), d = r.z(5), A = a * a, B = 2 * a * b, C = b * b; return { q: `(${P(a, b)})^2(${P(c, d)})`, a: P(A * c, A * d + B * c, B * d + C * c, C * d), et: [`\\left(${T(P(A, B, C))}\\right)\\left(${T(P(c, d))}\\right)`] }; },
      r => { const a = r.i(1, 5), b = r.z(5); return { q: `(${co(a, 'e^x')}${cp(b, 'e^(-x)')})^2`, a: `${co(a * a, 'e^(2x)')}${sg(2 * a * b)}${cp(b * b, 'e^(-2x)')}`, et: ['\\mathrm{e}^{x}\\times\\mathrm{e}^{-x}=1\\text{ et }\\left(\\mathrm{e}^{x}\\right)^2=\\mathrm{e}^{2x}'] }; },
      r => { const a = r.z(5), b = r.z(6); return { q: `(${P(1, a, b)})^2`, a: P(1, 2 * a, a * a + 2 * b, 2 * a * b, b * b), et: [`\\left(${T(P(1, a, b))}\\right)\\left(${T(P(1, a, b))}\\right)`] }; },
      r => { const a = r.i(1, 3), b = r.z(3), c = r.i(2, 4), d = r.z(5); return { q: `(${P(a, b)})^3-(${P(c, d)})^2`, a: P(a ** 3, 3 * a * a * b - c * c, 3 * a * b * b - 2 * c * d, b ** 3 - d * d), et: [`${T(P(a ** 3, 3 * a * a * b, 3 * a * b * b, b ** 3))}-\\left(${T(P(c * c, 2 * c * d, d * d))}\\right)`] }; }]],
    fac: ['Formes composées', [
      r => { const a = r.i(2, 6), b = r.z(8), c = r.i(1, 5), d = r.z(8), u = [a - c, b - d], v = [a + c, b + d]; if (!u[0] || !u[1] || !v[1] || gcd(...u) > 1 || gcd(...v) > 1) return; return { q: `(${P(a, b)})^2-(${P(c, d)})^2`, a: `(${P(...u)})(${P(...v)})`, et: [`\\left[(${T(P(a, b))})-(${T(P(c, d))})\\right]\\left[(${T(P(a, b))})+(${T(P(c, d))})\\right]`] }; },
      r => { const p = r.z(5), q = r.z(5), u = r.z(6); if (p >= q || 2 - p - q === 0) return; return { q: `(${P(2, u)})e^(-x)-(${P(1, 2 - p - q, u + p * q)})e^(-x)`, a: `-(${P(1, -p)})(${P(1, -q)})e^(-x)`, et: [`\\left(${T(P(-1, p + q, -p * q))}\\right)\\mathrm{e}^{-x}`, `\\text{trinôme de racines }${p}\\text{ et }${q}`] }; },
      r => { const p = r.i(1, 5), q = r.i(1, 6); if (p >= q) return; return { q: P(1, 0, -p * p - q * q, 0, p * p * q * q), a: `(${P(1, -p)})(${P(1, p)})(${P(1, -q)})(${P(1, q)})`, et: [`\\text{On pose }X=x^2\\text{ : racines }${p * p}\\text{ et }${q * q}`, `\\left(x^2-${p * p}\\right)\\left(x^2-${q * q}\\right)`] }; },
      r => { const a = r.i(2, 9), c = r.i(1, 5), d = r.z(8), m = r.b() ? 1 : -1, v = m * a + d; if (!v || gcd(c + 1, v) > 1) return; return { q: `x^2-${a * a}+(${P(1, -m * a)})(${P(c, d)})`, a: `(${P(1, -m * a)})(${P(c + 1, v)})`, et: [`x^2-${a * a}=(x-${a})(x+${a})`, `\\left(${T(P(1, -m * a))}\\right)\\left[(${T(P(1, m * a))})+(${T(P(c, d))})\\right]`] }; }]],
    equ: ['Changements de variable', [
      r => { const a = r.z(6), b = r.z(6), x = r.i(-4, 7), m = x + a; if (a >= b || m <= 0) return; const c = m * (x + b); return { q: `ln(${P(1, a)})+ln(${P(1, b)})=ln(${c})`, a: ['' + x], et: [`\\text{Il faut }x>${-a}\\text{.}`, `(${T(P(1, a))})(${T(P(1, b))})=${c}\\iff ${T(P(1, a + b, a * b - c))}=0`, `\\text{Racines }${x}\\text{ et }${-a - b - x}\\text{ ; on élimine }${-a - b - x}\\text{.}`] }; },
      r => { const p = r.i(1, 7), q = r.z(7); if (p === q || !(p + q)) return; const L = q > 0 ? [p, q] : [p]; return { q: `e^x${cp(p * q, 'e^(-x)')}=${p + q}`, a: L.map(n => n === 1 ? '0' : `ln(${n})`), et: ['\\text{On multiplie par }\\mathrm{e}^{x}\\text{ et on pose }X=\\mathrm{e}^{x}.', `${T(P(1, -p - q, p * q)).replace(/x/g, 'X')}=0\\text{ : }X=${p}\\text{ ou }X=${q}`] }; },
      r => { const p = r.i(1, 5), q = r.z(9); if (p * p === q || p * p + q === 0 || (q > 0 && !carre(q))) return; const L = ['' + -p, '' + p]; if (q > 0) L.push('' + -Math.sqrt(q), '' + Math.sqrt(q)); return { q: `${P(1, 0, -p * p - q, 0, p * p * q)}=0`, a: L, et: [`\\text{On pose }X=x^2:\\ ${T(P(1, -p * p - q, p * p * q)).replace(/x/g, 'X')}=0`, `x^2=${p * p}\\text{ ou }x^2=${q}`] }; },
      r => { const p = r.z(6), q = r.z(6); if (p >= q || !(p + q)) return; return { q: `e^(x^2)=e^(${P(p + q, -p * q)})`, a: ['' + p, '' + q], et: [`x^2=${T(P(p + q, -p * q))}`, `${T(P(1, -p - q, p * q))}=0`] }; },
      r => { const p = r.z(3), q = r.z(3); if (p >= q || !(p + q)) return; const s = p + q; return { q: `(ln(x))^2${cp(-s, 'ln(x)')}${sg(p * q)}=0`, a: [`e^(${p})`, `e^(${q})`], et: [`\\text{Pour }x>0\\text{, on pose }X=\\ln(x):\\ ${T(P(1, -s, p * q)).replace(/x/g, 'X')}=0`, `X=${p}\\text{ ou }X=${q}`] }; }]],
    ine: ['Tableaux de signes, exp et ln', [
      r => { const p = r.z(6), q = r.z(6), k = r.z(6); if (p >= q || !(p + q) || k === p || k === q) return; const pts = [[p, 1], [q, 1], [k, 0]].sort((u, v) => u[0] - v[0]).map(u => ['' + u[0], u[1]]); return ineq([`(${P(1, -p - q, p * q)})/(${P(1, -k)})`, '0'], r.p(['<', '>', '<=', '>=']), pts, [`\\text{Numérateur nul en }${p}\\text{ et }${q}\\text{, valeur interdite }${k}\\text{.}`, '\\text{On dresse le tableau de signes.}']); },
      r => { const a = r.i(2, 6), b = r.z(8), k = r.z(6), c = r.i(1, 5); if (a === c || !(a * k + b)) return; const z = fr(-b - c * k, a - c), pts = [[z, 1], ['' + k, 0]].sort((u, v) => ev(parse(u[0])) - ev(parse(v[0]))); return ineq([`(${P(a, b)})/(${P(1, -k)})`, '' + c], r.p(['<=', '>=']), pts, [`\\text{On se ramène à }\\dfrac{${T(P(a - c, b + c * k))}}{${T(P(1, -k))}}\\text{ comparé à }0\\text{.}`, '\\text{On ne multiplie pas par }' + T(P(1, -k)) + '\\text{, dont le signe varie.}']); },
      r => { const p = r.i(2, 6), q = r.i(3, 9); if (p >= q) return; return ineq([`e^(2x)-${p + q}e^x+${p * q}`, '0'], r.p(['<', '>', '<=', '>=']), [[`ln(${p})`, 1], [`ln(${q})`, 1]], [`\\text{On pose }X=\\mathrm{e}^{x}:\\ (X-${p})(X-${q})`, '\\text{On conclut avec la croissance de }\\ln\\text{.}']); },
      r => { const a = r.z(6), b = r.z(6), x = r.i(-4, 7), m = x + a; if (a >= b || m <= 0) return; const c = m * (x + b); return ineq([`ln(${P(1, a)})+ln(${P(1, b)})`, `ln(${c})`], r.p(['<=', '>=']), [['' + x, 1]], [`\\text{Il faut }x>${-a}\\text{.}`, `\\text{On étudie le signe de }${T(P(1, a + b, a * b - c))}\\text{, de racines }${-a - b - x}\\text{ et }${x}\\text{.}`], '' + -a); }]],
    num: ['Racines, ln et exp mêlés', [
      r => { const b = r.p([2, 3, 5, 7]), a = r.i(2, 6), c = r.i(2, 5), k = r.i(2, 4) * (r.b() ? 1 : -1), t = a + k * c; if (!t || a === c) return; return { q: `sqrt(${a * a * b})${k < 0 ? '-' : '+'}${Math.abs(k)}sqrt(${c * c * b})`, a: co(t, `sqrt(${b})`), f: 'rac', c: `Écrire sous la forme a√${b}.`, et: [`${a}\\sqrt{${b}}${k < 0 ? '-' : '+'}${Math.abs(k)}\\times ${c}\\sqrt{${b}}`] }; },
      r => { const p = r.p([2, 2, 3, 5]), M = p === 2 ? 5 : 3, m = r.i(2, M), n = r.i(1, M), k = r.i(2, 4), u = m - 2 * n + 2 * k; if (m === n || !u || m % 2 === 0) return; return { q: `ln(sqrt(${p ** m}))+ln(1/${p ** n})+${k}ln(${p})`, a: u % 2 ? `${u}/2*ln(${p})` : co(u / 2, `ln(${p})`), f: 'ln', c: `Écrire en fonction de ln(${p}).`, et: [`\\dfrac{${m}}{2}\\ln(${p})-${n === 1 ? '' : n}\\ln(${p})+${k}\\ln(${p})`] }; },
      r => { const a = r.i(2, 4), p = r.i(2, 5), q = r.i(2, 9); if (gcd(p, q) > 1) return; return { q: `e^(${a}ln(${p})-ln(${q}))`, a: fr(p ** a, q), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [`\\dfrac{\\mathrm{e}^{\\ln(${p ** a})}}{\\mathrm{e}^{\\ln(${q})}}`] }; },
      r => { const a = r.z(5), b = r.i(1, 5); return { q: `ln(e^(${a})*sqrt(e))-ln(1/e^${b})`, a: fr(2 * a + 1 + 2 * b, 2), f: 'frac', c: 'Écrire sous forme de fraction irréductible.', et: [`${a}+\\dfrac{1}{2}+${b}`] }; }]],
    der: ['Formes de bac', [
      r => { const a = r.i(1, 9), b = r.i(1, 9); if (a === b) return; return { q: `ln((${P(1, a)})/(${P(1, b)}))`, a: `${b - a < 0 ? '-' : ''}${Math.abs(b - a)}/((${P(1, a)})(${P(1, b)}))`, et: ["\\left(\\ln u\\right)'=\\dfrac{u'}{u}\\text{ avec }u'(x)=" + `\\dfrac{${b - a}}{(${T(P(1, b))})^2}`] }; },
      r => { const a = r.p([-3, -2, 2, 3, 4]), b = r.i(1, 6); return { q: `e^(${P(a, 0)})/(${P(1, b)})`, a: `((${P(a, a * b - 1)})e^(${P(a, 0)}))/(${P(1, b)})^2`, et: ["\\left(\\dfrac{u}{v}\\right)'=\\dfrac{u'v-uv'}{v^2}", `\\dfrac{${a}\\,\\mathrm{e}^{${T(P(a, 0))}}(${T(P(1, b))})-\\mathrm{e}^{${T(P(a, 0))}}}{(${T(P(1, b))})^2}`] }; },
      r => { const a = r.i(1, 7), b = r.i(1, 9); return { q: `sqrt(${P(a, 0, b)})`, a: `(${P(a, 0)})/sqrt(${P(a, 0, b)})`, et: ["\\left(\\sqrt{u}\\right)'=\\dfrac{u'}{2\\sqrt{u}}"] }; },
      r => { const a = r.z(6), n = r.i(1, 3); return { q: `(ln(x)${sg(a)})/x${n > 1 ? '^' + n : ''}`, a: `(${1 - n * a ? 1 - n * a : ''}-${n > 1 ? n : ''}ln(x))/x^${n + 1}`, et: ["\\left(\\dfrac{u}{v}\\right)'=\\dfrac{u'v-uv'}{v^2}"] }; },
      r => { const a = r.z(6), b = r.i(1, 7); if (!(a + b)) return; return { q: `(e^x${sg(-a)})/(e^x+${b})`, a: `(${co(a + b, 'e^x')})/(e^x+${b})^2`, et: [`\\dfrac{\\mathrm{e}^{x}(\\mathrm{e}^{x}+${b})-(\\mathrm{e}^{x}${sg(-a)})\\mathrm{e}^{x}}{(\\mathrm{e}^{x}+${b})^2}`] }; },
      r => { const a = r.i(1, 4), b = r.z(6), k = r.i(2, 5); return { q: `(${P(a, b)})ln(${P(k, 0)})`, a: `${co(a, `ln(${P(k, 0)})`)}+(${P(a, b)})/x`, et: [`\\left(\\ln(${k}x)\\right)'=\\dfrac{1}{x}`, `${a}\\ln(${k}x)+(${T(P(a, b))})\\times\\dfrac{1}{x}`] }; }]],
  };
  for (const t in N3) { const h = themes[t]; h.g = { 0: h.g[1], 1: h.g[2], 2: h.g[3], 3: N3[t][1] }; h.niv.push(N3[t][0]); }
  themes.dev.ex = '(2x-3)(x+4)'; themes.fac.ex = '9x^2-25'; themes.equ.ex = '2x^2-5x+3=0'; themes.ine.ex = '(x^2-x-6)/(x-1)>=0'; themes.der.ex = 'x^2*e^(3x)';

  const pi = '+inf', mi = '-inf', sgn = k => k > 0 ? pi : mi, bout = r => r.b() ? pi : mi;
  themes.lim = { nom: 'Limites', c: 'Déterminer la limite.', k: 'lim', niv: ['Polynômes', 'Quotients, limites en un réel', 'Composition et comparaison', 'Croissances comparées'], exl: ['(x^2+3x)e^x', mi],
    g: {
      0: [r => { const n = r.i(2, 3), c = [r.z(5)]; for (let i = 0; i < n; i++) c.push(r.z(9)); const at = bout(r); return { q: P(...c), at, a: sgn(c[0] * (at === mi && n % 2 ? -1 : 1)), et: [F(c)] }; }],
      1: [r => { const n = r.i(1, 3), m = r.i(1, 3), u = [r.z(6)], v = [r.z(5)]; for (let i = 0; i < n; i++) u.push(r.z(7)); for (let i = 0; i < m; i++) v.push(r.z(7)); const at = bout(r), s = u[0] / v[0] * (at === mi && (n - m) % 2 ? -1 : 1); return { q: `(${P(...u)})/(${P(...v)})`, at, a: n === m ? fr(u[0], v[0]) : n < m ? '0' : sgn(s), et: [`\\dfrac{${F(u)}}{${F(v)}}`] }; },
        r => { const a = r.z(5), b = r.z(8), c = r.z(5), m = r.b() ? 1 : -1, d = r.b() ? '+' : '-', k = a * c + b; if (!k) return; const den = m * (d === '+' ? 1 : -1); return { q: `(${P(a, b)})/(${P(m, -m * c)})`, at: c + d, a: sgn(k * den), et: [`\\text{Le numérateur tend vers }${k}\\text{ et le dénominateur vers }0^{${den > 0 ? '+' : '-'}}\\text{.}`] }; },
        r => { const a = r.z(5), b = r.z(8), c = r.z(4), k = a * c + b; if (!k) return; return { q: `(${P(a, b)})/(${P(1, -c)})^2`, at: '' + c, a: sgn(k), et: [`\\text{Le numérateur tend vers }${k}\\text{ et le dénominateur vers }0^{+}\\text{.}`] }; }],
      2: [r => { const k = r.i(1, 5), c = r.i(1, 3), b = r.z(9), d = r.i(1, 9); return { q: `sqrt((${P(k * k * c, b)})/(${P(c, d)}))`, at: pi, a: '' + k, et: [`X=\\dfrac{${T(P(k * k * c, b))}}{${T(P(c, d))}}\\text{ tend vers }${k * k}\\text{, puis on compose avec }\\sqrt{X}.`] }; },
        r => { const a = r.z(5), b = r.z(7), at = bout(r), up = (a > 0) === (at === pi); return { q: `e^(${P(a, b)})`, at, a: up ? pi : '0', et: [`X=${T(P(a, b))}\\text{ tend vers }${up ? '+' : '-'}\\infty\\text{, puis on compose avec }\\mathrm{e}^{X}.`] }; },
        r => { const c = r.i(1, 3), k = r.z(4), b = r.z(8), d = r.z(8); if (b === k * d) return; const at = bout(r); return { q: `e^((${P(c * k, b)})/(${P(c, d)}))`, at, a: k === 1 ? 'e' : `e^(${k})`, et: [`X=\\dfrac{${T(P(c * k, b))}}{${T(P(c, d))}}\\text{ tend vers }${k}\\text{, puis on compose avec }\\mathrm{e}^{X}.`] }; },
        r => { const a = r.z(5), b = r.i(2, 7), f = r.p(['sin', 'cos']), at = bout(r); return { q: `${P(a, 0)}+${b}${f}(x)`, at, a: sgn(a * (at === pi ? 1 : -1)), et: [`${T(P(a, -b))}\\leqslant ${T(P(a, 0))}+${b}\\${f}(x)\\leqslant ${T(P(a, b))}`, '\\text{On conclut par comparaison.}'] }; },
        r => { const a = r.z(6), b = r.i(2, 7), f = r.p(['sin', 'cos']); return { q: `(${P(a, 0)}+${b}${f}(x))/x`, at: pi, a: '' + a, et: [`${a}+\\dfrac{${b}\\${f}(x)}{x}\\text{ et }-\\dfrac{${b}}{x}\\leqslant\\dfrac{${b}\\${f}(x)}{x}\\leqslant\\dfrac{${b}}{x}`, '\\text{On conclut par encadrement.}'] }; }],
      3: [r => { const c = [r.z(4), r.z(6), r.z(6)]; return { q: `(${P(...c)})e^x`, at: mi, a: '0', et: [`\\text{On développe : chaque }x^n\\mathrm{e}^{x}\\text{ tend vers }0\\text{ en }-\\infty\\text{.}`] }; },
        r => { const n = r.i(1, 3), k = r.i(2, 9), a = r.i(1, 4); return { q: `${co(a, 'e^x')}-${k}x${n > 1 ? '^' + n : ''}`, at: pi, a: pi, et: [`\\mathrm{e}^{x}\\left(${a}-\\dfrac{${k}x${n > 1 ? '^' + n : ''}}{\\mathrm{e}^{x}}\\right)\\text{ et }\\dfrac{x${n > 1 ? '^' + n : ''}}{\\mathrm{e}^{x}}\\text{ tend vers }0.`] }; },
        r => { const a = r.z(6), b = r.z(6), c = r.i(1, 5), d = r.i(1, 6), at = bout(r); if (a * d === b * c) return; return { q: `(${co(a, 'e^x')}${sg(b)})/(${co(c, 'e^x')}+${d})`, at, a: at === pi ? fr(a, c) : fr(b, d), et: [at === pi ? `\\dfrac{\\mathrm{e}^{x}\\left(${a}${b < 0 ? '-' : '+'}${Math.abs(b)}\\mathrm{e}^{-x}\\right)}{\\mathrm{e}^{x}\\left(${c}+${d}\\mathrm{e}^{-x}\\right)}` : '\\mathrm{e}^{x}\\text{ tend vers }0\\text{ : il n\'y a pas de forme indéterminée.}'] }; },
        r => { const a = r.z(4) * 2; return { q: `sqrt(${P(1, a, 0)})-x`, at: pi, a: '' + a / 2, et: [`\\dfrac{${T(P(a, 0))}}{\\sqrt{${T(P(1, a, 0))}}+x}=\\dfrac{${a}}{\\sqrt{1${a < 0 ? '-' : '+'}\\frac{${Math.abs(a)}}{x}}+1}`] }; },
        r => { const a = r.z(5), b = r.z(8); return { q: `(${P(a, b)})/e^x`, at: mi, a: sgn(-a), et: [`\\text{Le numérateur tend vers }${a > 0 ? '-' : '+'}\\infty\\text{ et }\\mathrm{e}^{x}\\text{ vers }0^{+}\\text{.}`] }; },
        r => { const n = r.i(1, 3), b = r.z(6), k = r.i(1, 3); return { q: `(x${n > 1 ? '^' + n : ''}${sg(b)})e^(${P(-k, 0)})`, at: pi, a: '0', et: [`\\text{Croissances comparées : }x${n > 1 ? '^' + n : ''}\\,\\mathrm{e}^{${T(P(-k, 0))}}\\text{ tend vers }0.`] }; },
        r => { const a = r.z(5), d = r.b() ? '+' : '-', up = (a > 0) === (d === '+'); return { q: `e^(${a}/x)`, at: '0' + d, a: up ? pi : '0', et: [`X=${T(a + '/x')}\\text{ tend vers }${up ? '+' : '-'}\\infty.`] }; }],
    } };
  /* ---------- « Fractions et racines » et « Ln et exp », tirés de l'ancien thème « num » ---------- */
  const IRR = 'Écrire sous forme de fraction irréductible.', num = themes.num; delete themes.num;
  themes.frac = { nom: 'Fractions et racines', c: 'Calculer.', k: 'expr', ex: '(2/3-1/4):(5/6)', niv: ['Sommes de fractions', 'Calculs enchaînés', 'Puissances, fractions à étages', 'Racines carrées'],
    g: { 0: num.g[0], 1: num.g[1],
      2: [r => { const a = r.i(1, 7), b = r.i(2, 5), c = r.i(1, 4), d = r.i(1, 4), e = r.i(1, 7), f = r.i(2, 5); if (gcd(a, b) > 1 || gcd(e, f) > 1 || d * f === e) return; return { q: `(${a}/${b}+${c})/(${d}-${e}/${f})`, a: fr((a + c * b) * f, b * (d * f - e)), f: 'frac', c: IRR, et: [`${T(fr(a + c * b, b))}\\div\\left(${T(fr(d * f - e, f))}\\right)`] }; },
        r => { const [p, q] = r.p([[2, 3], [2, 5], [3, 5]]), a = r.i(2, 6), b = r.i(1, 5), c = r.i(2, 6), d = r.i(1, 5), u = a - c, v = b - d; if (!u || !v || Math.abs(u) > 3 || Math.abs(v) > 2) return; return { q: `(${p}^${a}*${q}^${b})/(${p}^${c}*${q}^${d})`, a: fr((u > 0 ? p ** u : 1) * (v > 0 ? q ** v : 1), (u < 0 ? p ** -u : 1) * (v < 0 ? q ** -v : 1)), f: 'frac', c: IRR, et: [`${p}^{${a}-${c}}\\times ${q}^{${b}-${d}}=${p}^{${u}}\\times ${q}^{${v}}`] }; },
        r => { const a = r.i(1, 5), b = r.i(2, 5), c = r.i(1, 7), d = r.i(2, 6), m = r.b() ? 1 : -1; if (gcd(a, b) > 1 || gcd(c, d) > 1 || a * a * d + m * c * b * b === 0) return; return { q: `(${a}/${b})^2${m > 0 ? '+' : '-'}${c}/${d}`, a: fr(a * a * d + m * c * b * b, b * b * d), f: 'frac', c: IRR, et: [`\\dfrac{${a * a}}{${b * b}}${m > 0 ? '+' : '-'}\\dfrac{${c}}{${d}}`] }; }],
      3: [N3.num[1][0],
        r => { const a = r.i(1, 6), b = r.p([2, 3, 5, 6, 7]), m = r.b() ? 1 : -1; return { q: `(${a}${m > 0 ? '+' : '-'}sqrt(${b}))^2`, a: `${a * a + b}${m > 0 ? '+' : '-'}${2 * a}sqrt(${b})`, f: 'rac2', c: 'Développer et réduire.', et: [`${a}^2${m > 0 ? '+' : '-'}2\\times ${a}\\sqrt{${b}}+\\left(\\sqrt{${b}}\\right)^2`] }; },
        r => { const b = r.p([2, 3, 5, 6, 7]), k = r.i(1, 9), g = gcd(k, b), n = k / g, d = b / g; return { q: `${k}/sqrt(${b})`, a: `${n > 1 ? n : ''}sqrt(${b})${d > 1 ? '/' + d : ''}`, f: 'den', c: 'Écrire sans racine carrée au dénominateur.', et: [`\\dfrac{${k}\\times\\sqrt{${b}}}{\\sqrt{${b}}\\times\\sqrt{${b}}}`] }; }] } };
  const UNE = 'Écrire avec une seule exponentielle.', LNX = 'Écrire en fonction de ln(x), pour x > 0.';
  themes.lnexp = { nom: 'Ln et exp', c: 'Calculer.', k: 'expr', ex: '2ln(3)+ln(5)', niv: ['Premières règles', 'Propriétés de ln et de exp', 'Calculs mêlés', 'Avec une variable'],
    g: {
      0: [r => { const a = r.i(2, 9), b = r.i(2, 9); if (a === b) return; return { q: `ln(${a})+ln(${b})`, a: `ln(${a * b})`, f: 'ln', c: 'Écrire avec un seul logarithme.', et: ['\\ln(a)+\\ln(b)=\\ln(ab)'] }; },
        r => { const a = r.z(8), b = r.z(8), n = a + b; if (!n || n === 1) return; return { q: `e^(${a})*e^(${b})`, a: `e^(${n})`, f: 'exp', c: UNE, et: [`\\mathrm{e}^{${a}${sg(b)}}`] }; },
        r => { const a = r.i(2, 9), b = r.i(2, 9); return { q: `ln(${a * b})-ln(${b})`, a: `ln(${a})`, f: 'ln', c: 'Écrire avec un seul logarithme.', et: ['\\ln(a)-\\ln(b)=\\ln\\left(\\dfrac{a}{b}\\right)'] }; },
        r => { const a = r.z(7), b = r.i(2, 5); return { q: `(e^(${a}))^${b}`, a: `e^(${a * b})`, f: 'exp', c: UNE, et: [`\\mathrm{e}^{${a}\\times ${b}}`] }; },
        r => { const a = r.i(2, 9), b = r.z(9); if (a + b === 0) return; return { q: `e^(ln(${a}))+ln(e^(${b}))`, a: '' + (a + b), f: 'frac', et: [`${a}${sg(b)}`] }; }],
      1: num.g[2], 2: N3.num[1].slice(1),
      3: [r => { const a = r.z(5), b = r.z(7), c = r.z(5), d = r.z(7); if (!(a + c) || !(b + d)) return; return { q: `e^(${P(a, b)})*e^(${P(c, d)})`, a: `e^(${P(a + c, b + d)})`, f: 'ex1', c: UNE, et: ['\\text{On ajoute les exposants.}'] }; },
        r => { const a = r.i(2, 5), b = r.i(2, 5), c = r.i(1, 7), k = a + b - c; if (!k) return; return { q: `ln(x^${a})+ln(x^${b})-${c > 1 ? c : ''}ln(x)`, a: co(k, 'ln(x)'), f: 'lnx', c: LNX, et: [`${a}\\ln(x)+${b}\\ln(x)-${c > 1 ? c : ''}\\ln(x)`] }; },
        r => { const a = r.z(5), b = r.z(7), c = r.z(5), d = r.z(7); if (a === c || b === d) return; return { q: `e^(${P(a, b)})/e^(${P(c, d)})`, a: `e^(${P(a - c, b - d)})`, f: 'ex1', c: UNE, et: ['\\text{On soustrait les exposants.}'] }; },
        r => { const a = r.z(6), b = r.i(2, 6); return { q: `ln(e^(${a})*x^${b})`, a: `${a}+${b}ln(x)`, f: 'lnx', c: LNX, et: [`\\ln\\left(\\mathrm{e}^{${a}}\\right)+\\ln\\left(x^{${b}}\\right)`] }; },
        r => { const a = r.z(4), b = r.z(5), n = r.i(2, 4), c = r.z(5); if (a * n + c === 0) return; return { q: `(e^(${P(a, b)}))^${n}*e^(${P(c, 0)})`, a: `e^(${P(a * n + c, b * n)})`, f: 'ex1', c: UNE, et: [`\\mathrm{e}^{${T(P(a * n, b * n))}}\\times\\mathrm{e}^{${T(P(c, 0))}}`] }; }] } };

  /* ---------- « Primitives et intégrales » : b = [A, B] sont les bornes, m = 1 pour une valeur moyenne ---------- */
  const EX = u => `\\mathrm{e}^{${T(u)}}`, cro = (F, A, B) => `\\left[${T(F)}\\right]_{${T(`${A}`)}}^{${T(`${B}`)}}`;
  const integ = (q, A, B, a, et) => ({ q, b: ['' + A, '' + B], a, f: 'val', c: 'Calculer l’intégrale.', et });
  const POS = 'Donner une primitive de f sur ]0 ; +∞[.';
  themes.prim = { nom: 'Primitives et intégrales', c: 'Donner une primitive de f.', k: 'expr', f: 'prim', ext: '\\int_0^1 (2x+1)\\,\\mathrm{e}^{x}\\,\\mathrm{d}x', niv: ['Primitives usuelles', 'Formes composées', 'Intégrales', 'Par parties, valeur moyenne'],
    g: {
      0: [r => { const a = r.z(4), b = r.z(6), c = r.z(9); return { q: P(3 * a, 2 * b, c), a: P(a, b, c, 0), et: ['x^n\\text{ a pour primitive }\\dfrac{x^{n+1}}{n+1}.'] }; },
        r => { const a = r.z(7), b = r.z(6); return { q: `${co(a, 'e^x')}${cp(2 * b, 'x')}`, a: `${co(a, 'e^x')}${cp(b, 'x^2')}`, et: ['\\mathrm{e}^{x}\\text{ est sa propre primitive.}'] }; },
        r => { const a = r.z(9), b = r.z(9); return { q: `${a}/x${sg(b)}`, a: `${co(a, 'ln(x)')}${cp(b, 'x')}`, c: POS, et: ['\\dfrac{1}{x}\\text{ a pour primitive }\\ln(x)\\text{ sur }]0\\,;+\\infty[.'] }; },
        r => { const a = r.z(9), b = r.z(9); return { q: `${a}/x^2${sg(b)}`, a: `${-a}/x${cp(b, 'x')}`, c: POS, et: ['\\dfrac{1}{x^2}\\text{ a pour primitive }-\\dfrac{1}{x}.'] }; },
        r => { const a = r.i(1, 9), b = r.z(5); return { q: `${a}/sqrt(x)${cp(2 * b, 'x')}`, a: `${2 * a}sqrt(x)${cp(b, 'x^2')}`, c: POS, et: ['\\dfrac{1}{\\sqrt{x}}\\text{ a pour primitive }2\\sqrt{x}.'] }; }],
      1: [r => { const a = r.z(6), m = r.i(1, 5), b = r.z(8); if (Math.abs(a) === 1) return; return { q: `${m * a}e^(${P(a, b)})`, a: `${m > 1 ? m : ''}e^(${P(a, b)})`, et: ["u'\\,\\mathrm{e}^{u}\\text{ a pour primitive }\\mathrm{e}^{u}."] }; },
        r => { const a = r.i(2, 6), b = r.z(8), n = r.i(2, 5); return { q: `${a}(${P(a, b)})^${n}`, a: `(${P(a, b)})^${n + 1}/${n + 1}`, et: ["u'u^n\\text{ a pour primitive }\\dfrac{u^{n+1}}{n+1}."] }; },
        r => { const a = r.i(1, 5), b = r.i(1, 9); return { q: `(${2 * a}x)/(${P(a, 0, b)})`, a: `ln(${P(a, 0, b)})`, et: ["\\dfrac{u'}{u}\\text{ a pour primitive }\\ln(u)\\text{ quand }u>0."] }; },
        r => { const a = r.z(4), b = r.z(6); return { q: `${2 * a}x*e^(${P(a, 0, b)})`, a: `e^(${P(a, 0, b)})`, et: ["u'\\,\\mathrm{e}^{u}\\text{ a pour primitive }\\mathrm{e}^{u}."] }; },
        r => { const a = r.i(1, 7), b = r.i(1, 9); return { q: `(${P(a, 0)})/sqrt(${P(a, 0, b)})`, a: `sqrt(${P(a, 0, b)})`, et: ["\\dfrac{u'}{2\\sqrt{u}}\\text{ a pour primitive }\\sqrt{u}."] }; }],
      2: [r => { const a = r.z(2), b = r.z(4), c = r.z(6), A = r.i(-1, 1), B = A + r.i(1, 2), F = x => a * x ** 3 + b * x * x + c * x; return integ(P(3 * a, 2 * b, c), A, B, '' + (F(B) - F(A)), [cro(P(a, b, c, 0), A, B)]); },
        r => { const a = r.z(4), k = r.i(1, 4), B = r.i(1, 3); if (Math.abs(a * k) === 1) return; return integ(`${a * k}e^(${P(a, 0)})`, 0, B, `${k > 1 ? k : ''}e^(${a * B})-${k}`, [cro(`${k > 1 ? k : ''}e^(${P(a, 0)})`, 0, B)]); },
        r => { const a = r.i(1, 9), B = r.i(2, 9); return integ(`${a}/x`, 1, B, `${a > 1 ? a : ''}ln(${B})`, [cro(`${a > 1 ? a : ''}ln(x)`, 1, B)]); },
        r => { const b = r.i(1, 6), B = r.i(1, 4), v = fr(B * B + b, b); return integ(`(2x)/(x^2+${b})`, 0, B, `ln(${v})`, [cro(`ln(x^2+${b})`, 0, B), `\\ln(${B * B + b})-\\ln(${b})`]); },
        r => { const a = r.i(1, 9), A = r.i(1, 3), B = A + r.i(1, 3); return integ(`${a}/x^2`, A, B, fr(a * (B - A), A * B), [cro(`-${a}/x`, A, B)]); }],
      3: [r => { const a = r.z(5), b = r.z(6); if (a === b) return; return integ(`(${P(a, b)})e^x`, 0, 1, `${co(b, 'e')}${sg(a - b)}`, ["\\text{On intègre par parties avec }u(x)=" + T(P(a, b)) + "\\text{ et }v'(x)=\\mathrm{e}^{x}\\text{.}", `${cro(`(${P(a, b)})e^x`, 0, 1)}${a < 0 ? '+' : '-'}${Math.abs(a) === 1 ? '' : Math.abs(a)}\\int_0^1\\mathrm{e}^{x}\\,\\mathrm{d}x`]); },
        r => { const n = r.i(1, 3), B = r.b() ? 'e' : '' + r.i(2, 3), N = n + 1; return integ(`x${n > 1 ? '^' + n : ''}*ln(x)`, 1, B, B === 'e' ? `(${n > 1 ? n : ''}e^${N}+1)/${N * N}` : `(${B ** N}ln(${B}))/${N}-${fr(B ** N - 1, N * N)}`, [`\\text{On intègre par parties avec }u(x)=\\ln(x)\\text{ et }v(x)=\\dfrac{x^{${N}}}{${N}}\\text{.}`, `${cro(`x^${N}/${N}*ln(x)`, 1, B)}-\\int_{1}^{${T(B)}}\\dfrac{x${n > 1 ? `^{${n}}` : ''}}{${N}}\\,\\mathrm{d}x`]); },
        r => { const a = r.z(3), b = r.z(4), c = r.z(6), A = r.i(-2, 1), B = A + r.i(2, 3), F = x => a * x ** 3 + b * x * x + c * x; return { q: P(3 * a, 2 * b, c), b: ['' + A, '' + B], m: 1, a: fr(F(B) - F(A), B - A), f: 'val', c: `Calculer la valeur moyenne de f sur [${A} ; ${B}].`.replace(/-/g, '−'), et: [`\\dfrac{1}{${B - A}}\\int_{${A}}^{${B}}f(x)\\,\\mathrm{d}x=\\dfrac{1}{${B - A}}${cro(P(a, b, c, 0), A, B)}`] }; },
        r => { const a = r.i(1, 5), b = r.z(6), B = r.i(1, 3); if (!(a + b) || a * B + a + b === 0) return; const k = a * B + a + b; return integ(`(${P(a, b)})e^(-x)`, 0, B, `${a + b}${cp(-k, `e^(-${B})`)}`, [`\\text{On intègre par parties avec }u(x)=${T(P(a, b))}\\text{ et }v(x)=-\\mathrm{e}^{-x}\\text{.}`, `${cro(`-(${P(a, b)})e^(-x)`, 0, B)}+\\int_0^{${B}}${a === 1 ? '' : a}\\,\\mathrm{e}^{-x}\\,\\mathrm{d}x`]); }],
    } };
  const atx = at => at === pi ? '+' + inf : at === mi ? '-' + inf : /[+-]$/.test(at) && at.length > 1 ? at.slice(0, -1) + '^{' + at.slice(-1) + '}' : at;
  const limq = (q, at) => { const n = parse(q); return `\\lim_{x\\to ${atx(at)}}` + (sum(n) ? `\\left(${tx(n)}\\right)` : tx(n)); };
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
      e.th = th; e.k = t.k; e.f = e.f || t.f; e.c = e.c || t.c;
      if (e.L) { e.a = detex(e.s); e.k = 'int'; }
      e.tq = e.b && !e.m ? `\\int_{${T(e.b[0])}}^{${T(e.b[1])}}${sum(parse(e.q)) ? `\\left(${T(e.q)}\\right)` : T(e.q)}\\,\\mathrm{d}x` : e.at ? limq(e.q, e.at) : (th === 'der' || e.f === 'prim' || e.m ? 'f(x)=' : '') + rel(e.q);
      e.ta = e.s || (e.k === 'lim' ? (e.a === pi ? '+' + inf : e.a === mi ? '-' + inf : T(e.a)) : e.k === 'set' ? SS(e.a) : (th === 'der' ? "f'(x)=" : e.f === 'prim' ? 'F(x)=' : '') + T(e.a));
      out.push(e);
    }
    return out;
  }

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
  return { themes, planche, check, latex, consigne, T, rel, limq, parse, ev, near, lval };
})();
if (typeof module !== 'undefined') module.exports = Calcul;
