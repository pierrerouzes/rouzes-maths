// Formules des figures : tout ce qui est mathématique dans un texte mis à jour par une figure s'écrit entre $…$ et passe par KaTeX.
const Formules = (() => {
  const vus = new Map(), ech = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // Les nombres arrivent déjà écrits à la française : 1 234,5 ; −2 ; 3 × 10^−5 ; 12 %
  const net = s => s.replace(/(\d),(?=\d)/g, '$1{,}').replace(/−/g, '-').replace(/\^(-?\d+)/g, '^{$1}').replace(/[\u00a0\u202f]?×[\u00a0\u202f]?/g, '\\times ').replace(/[\u00a0\u202f]?%/g, '\\,\\%').replace(/[\u00a0\u202f]/g, '\\,');
  const formule = s => { if (!vus.has(s)) { if (vus.size > 3000) vus.clear(); vus.set(s, window.katex ? katex.renderToString(net(s), { throwOnError: false, strict: false }) : ech(s)); } return vus.get(s); };
  // Une formule ne quitte pas la ponctuation qui la suit
  const html = s => s.split(/(\$[^$]+\$(?:[.,)]+|[\u00a0 ][;:?!])?)/).map((t, i) => { if (!(i % 2)) return ech(t); let [, f, q] = t.match(/^\$([^$]+)\$([^]*)$/); if (q && f.length >= 24) { f += q.replace(/^[\u00a0 ]/, '\\ ').replace(/[;:?!]/g, '\\text{$&}'); q = ''; } return q ? `<span class="nb">${formule(f)}${q.replace(' ', '\u00a0')}</span>` : formule(f); }).join('');
  // Lettres d'un dessin SVG : italique mathématique et indices, « x_0 », « ℓ + ε », « n = 3 »
  const svg = s => ech(s).replace(/([a-zA-Zα-ωΑ-Ω])(?:_(\d+))?/g, (m, l, k) => `<tspan class="mi">${l}</tspan>${k ? `<tspan dy=".28em" font-size=".72em">${k}</tspan><tspan dy="-.2em">\u200b</tspan>` : ''}`);
  // Valeur affichée à côté d'un curseur : en formule si c'est un nombre, sinon telle quelle
  const valeur = s => /^[−-]?[\d\u00a0\u202f, ]*\d([\u00a0\u202f]?%)?$/.test(s) ? formule(s) : ech(s);
  const met = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  return { html, svg, valeur, formule, ecrit: (el, s) => met(el, html(s)), note: (el, s) => met(el, valeur(s)) };
})();
