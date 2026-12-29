// Exercices de Python : le cadre où l'on écrit, l'exécution (js/python-ouvrier.js), la vérification et les messages en français.
{
const ech = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), DELAI = 6000, POINTS = /(?:\.{3,}|…)/;
const JETON = /(#.*)|('[^'\n]*'?|"[^"\n]*"?)|(\.{3,}|…)|\b(def|return|for|in|while|if|elif|else|from|import|and|or|not|True|False|None|break|print|range)\b|\b(\d+(?:\.\d+)?)\b/g;
const colore = s => { let h = '', i = 0; for (const m of s.matchAll(JETON)) { h += ech(s.slice(i, m.index)) + `<span class="${m[1] ? 'co' : m[2] ? 'ch' : m[3] ? 'tr' : m[4] ? 'mc' : 'no'}">${ech(m[0])}</span>`; i = m.index + m[0].length; } return h + ech(s.slice(i)); };

/* L'interpréteur : un seul fil pour la page, chargé quand on commence à écrire, relancé après une boucle sans fin */
let fil, attend, num = 0;
const adresse = document.querySelector('[data-ouvrier]').dataset.ouvrier;
const charge = () => fil ??= (() => { const w = new Worker(adresse, { type: 'module' }), f = { w, pret: new Promise((ok, non) => { w.onerror = e => { e.preventDefault?.(); non('panne'); attend?.('panne'); }; w.onmessage = ({ data: d }) => { if (d.pret) ok(); else if (d.panne) { non(d.panne); attend?.('panne'); } else attend?.(d); }; }) }; f.pret.catch(() => { fil = null; w.terminate(); }); return f; })();
async function demande(m) {
  let f; try { f = charge(); await f.pret; } catch { return 'panne'; }
  return new Promise(ok => { const n = ++num, t = setTimeout(() => { f.w.terminate(); if (fil === f) fil = null; charge(); fini('long'); }, DELAI), fini = r => { if (typeof r === 'object' && r.n !== n) return; clearTimeout(t); attend = null; ok(r); }; attend = fini; f.w.postMessage({ ...m, n }); });
}

/* Messages d'erreur */
const propre = s => s.replace(/[\u00a0\u202f]/g, ' ').replace(/\t/g, '    ').replace(/[ ]+$/gm, '');
function erreur([type, msg, trace], src, ou) {
  const L = src.split('\n'), T = [...trace.matchAll(/File "programme", line (\d+)/g)], n = T.length ? Math.min(+T.at(-1)[1], L.length) : 0, li = n ? L[n - 1] : '', dans = n ? `Ligne ${n} : ` : '', M = s => { const t = dans + s; return t[0].toUpperCase() + t.slice(1); };
  if (/SyntaxError|IndentationError/.test(type)) {
    if (!n) return `L’instruction ${ou === 'appel' ? 'écrite après >>> ' : ''}n’est pas correcte.`;
    // La vraie faute est parfois sur la ligne d'avant
    let k = n - 1; while (k > 0 && !L[k].trim()) k--;
    const sans = s => s.replace(/#.*/, '').trimEnd();
    for (const j of [k, k - 1]) { const s = sans(L[j] || ''); if (/^\s*(def|if|elif|else|while|for)\b/.test(s) && !s.endsWith(':')) return `Ligne ${j + 1} : il manque les deux-points à la fin de la ligne.`; }
    for (const j of [k, k - 1]) { const s = sans(L[j] || '');
      if (/\d,\d/.test(s.replace(/\w\([^()]*\)/g, ''))) return `Ligne ${j + 1} : la virgule décimale s’écrit avec un point, par exemple 0.5.`;
      if (/=[<>]/.test(s)) return `Ligne ${j + 1} : on écrit <= ou >=, avec le signe = en second.`;
      if (/^\s*(if|elif|while)\b[^=<>!]*[^=<>!]=[^=]/.test(s)) return `Ligne ${j + 1} : pour comparer deux valeurs, on écrit == et non =.`;
      if (/[×÷≤≥≠−²³]/.test(s)) return `Ligne ${j + 1} : Python ne connaît pas le symbole ${s.match(/[×÷≤≥≠−²³]/)[0]}. On écrit *, /, <=, >=, !=, - et **.`;
      if (/(^|[^\w.])\d+(\.\d+)?[a-zA-Z(]/.test(s)) return `Ligne ${j + 1} : le signe * est obligatoire dans un produit, par exemple 2*u.`;
      if ((s.match(/\(/g) || []).length !== (s.match(/\)/g) || []).length) return `Ligne ${j + 1} : il y a une parenthèse en trop ou en moins.`; }
    for (const j of [k, k - 1]) { const s = sans(L[j] || ''); if (s.endsWith(':') && !L.slice(j + 1).some(x => x.trim() && x.search(/\S/) > s.search(/\S/))) return `Ligne ${j + 1} : il manque des instructions après les deux-points, décalées vers la droite.`; }
    if (type === 'IndentationError' || (L[k - 1] || '').trimEnd().endsWith(':')) return `Ligne ${k + 1} : le décalage du début de ligne n’est pas correct. Les instructions d’un même bloc sont alignées, avec quatre espaces de plus que la ligne qui l’annonce.`;
    return M('la syntaxe n’est pas correcte. Vérifiez cette ligne et celle d’avant.');
  }
  if (type === 'NameError') { const x = (msg.match(/'(.+?)'/) || [])[1]; return M(/^(sqrt|exp|log|cos|sin|pi)$/.test(x) ? `${x} n’est pas connu. Il faut écrire au début du programme : from math import ${x}` : `le nom ${x} n’est pas défini${ou === 'appel' ? ' dans votre programme' : ' à cet endroit'}.`); }
  if (type === 'ZeroDivisionError') return M('division par zéro.');
  if (type === 'ValueError' && /domain/.test(msg)) return M('ce calcul n’est pas défini, par exemple la racine carrée ou le logarithme d’un nombre négatif.');
  if (type === 'RuntimeError' && /recursion|pystack/.test(msg)) return M('la fonction s’appelle elle-même sans jamais s’arrêter.');
  if (type === 'MemoryError') return 'Le programme demande trop de mémoire.';
  if (type === 'OverflowError') return M('un nombre devient trop grand pour être calculé.');
  if (type === 'TypeError') {
    if (/\d,\d/.test(li)) return M('la virgule décimale s’écrit avec un point, par exemple 0.5.');
    if (/\^/.test(li)) return M('une puissance s’écrit avec **, par exemple x**2.');
    const a = msg.match(/takes (\d+) positional arguments? but (\d+)/); if (a) return `La fonction attend ${a[1]} valeur${a[1] > 1 ? 's' : ''} entre parenthèses, et on lui en donne ${a[2]}.`;
    if (/callable/.test(msg)) return M('on utilise des parenthèses après un nombre ou une variable qui n’est pas une fonction. Dans un produit, le signe * est obligatoire.');
    if (/range|int/.test(msg) && /range/.test(li)) return M('range attend un nombre entier.');
    if (/NoneType/.test(msg)) return M('une valeur est vide (None). Une fonction utilisée ici ne renvoie sans doute rien.');
    return M('cette opération n’est pas possible entre ces deux types de valeurs.');
  }
  return M(`erreur ${type}${msg ? ` (${msg})` : ''}.`);
}
const LONG = 'Le programme ne s’arrête pas, il a été interrompu. La condition de la boucle while reste sans doute toujours vraie : vérifiez cette condition et ce qui change à chaque passage.', PANNE = 'Python n’a pas pu démarrer dans ce navigateur. Rechargez la page, ou essayez avec un navigateur plus récent.';

/* Un exercice où l'on écrit */
document.querySelectorAll('.pyx[data-ex]').forEach(z => {
  const E = JSON.parse(z.dataset.ex), num = z.querySelector('.nl'), vue = z.querySelector('.vue'), ta = z.querySelector('textarea'), ap = z.querySelector('.ap input'), so = z.querySelector('.so'), B = z.querySelectorAll('button');
  const depart = ta.value;
  const maj = () => { vue.innerHTML = colore(ta.value) + '\n'; const n = ta.value.split('\n').length; if (num.childElementCount !== n) num.innerHTML = '<i></i>'.repeat(n); };
  const ligne = k => [...num.children].forEach((x, i) => x.classList.toggle('er', i + 1 === k));
  const dit = (cl, txt, code = '') => { so.className = 'so ' + cl; so.innerHTML = (code ? `<pre>${ech(code)}</pre>` : '') + (txt ? `<p>${ech(txt)}</p>` : ''); const m = cl === 'non' && txt.match(/^Ligne (\d+)/); ligne(m ? +m[1] : 0); };
  const insere = t => { if (!document.execCommand('insertText', false, t)) { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); maj(); } };
  const debut = () => ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
  let sort = false;
  ta.addEventListener('input', () => { maj(); ligne(0); });
  ta.addEventListener('focus', () => { sort = false; charge(); }, { passive: true });
  // Pointillés : un clic les sélectionne en entier, et ce que l'on tape à côté les remplace
  const points = () => { if (ta.selectionStart !== ta.selectionEnd) return null; const p = ta.selectionStart; for (const m of ta.value.matchAll(/\.{3,}/g)) if (m.index <= p && p <= m.index + m[0].length) return [m.index, m.index + m[0].length]; return null; };
  ta.addEventListener('click', () => { const x = points(); if (x) ta.setSelectionRange(...x); });
  ta.addEventListener('beforeinput', e => { if (e.inputType !== 'insertText' || !e.data || /^[\s.]/.test(e.data) || !e.cancelable) return; const x = points(); if (!x) return; e.preventDefault(); ta.setSelectionRange(...x); insere(e.data); });
  // Entrée garde le décalage de la ligne, et l'augmente après deux-points
  ta.addEventListener('beforeinput', e => { if (e.inputType !== 'insertLineBreak' && e.inputType !== 'insertParagraph') return; e.preventDefault(); const l = ta.value.slice(debut(), ta.selectionStart); insere('\n' + l.match(/^ */)[0] + (/:\s*(#.*)?$/.test(l) ? '    ' : '')); });
  // Tab décale de quatre espaces ; après Échap, il reprend son rôle habituel et passe au bouton suivant
  ta.addEventListener('keydown', e => {
    if (e.key === 'Escape') { sort = true; return; }
    const d = debut(), av = ta.value.slice(d, ta.selectionStart), seul = ta.selectionStart === ta.selectionEnd;
    if (e.key === 'Tab' && !sort) {
      e.preventDefault(); if (seul && !e.shiftKey) return insere('    '.slice(av.length % 4));
      const f = ta.selectionEnd, bloc = ta.value.slice(d, f), neuf = e.shiftKey ? bloc.replace(/^ {1,4}/gm, '') : bloc.replace(/^(?=.)/gm, '    '); if (neuf === bloc) return; const c = ta.selectionStart;
      ta.setSelectionRange(d, f); insere(neuf); if (seul) { const p = Math.max(d, c + neuf.length - bloc.length); ta.setSelectionRange(p, p); } else ta.setSelectionRange(d, d + neuf.length);
    } else if (e.key === 'Backspace' && seul && av.length && !av.trim() && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); ta.setSelectionRange(ta.selectionStart - ((av.length - 1) % 4 + 1), ta.selectionStart); document.execCommand('delete') || (ta.setRangeText(''), maj()); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); B[0].click(); }
  });
  const src = () => { const s = propre(ta.value), k = s.split('\n').findIndex(l => POINTS.test(l.replace(/#.*/, ''))); if (k >= 0) { dit('non', `Ligne ${k + 1} : il reste des pointillés. Remplacez-les par votre réponse, sans en laisser.`); return null; } return s; };
  const occupe = async f => { B.forEach(b => b.disabled = true); const t = setTimeout(() => dit('att', 'Calcul en cours…'), 250); try { return await f(); } finally { clearTimeout(t); B.forEach(b => b.disabled = false); } };
  const lance = async () => { const s = src(); if (s === null) return; const appel = propre(ap.value).trim(), r = await occupe(() => demande({ src: s, appel }));
    if (r === 'panne' || r.panne) return dit('non', PANNE); if (r === 'long') return dit('non', LONG);
    const o = (appel ? `>>> ${appel}\n` : '') + r.sortie.replace(/\n$/, '');
    if (r.res) return dit('non', erreur(r.res.slice(1), s, r.res[0]), r.sortie.trim() ? r.sortie.replace(/\n$/, '') : '');
    dit('', r.sortie ? '' : 'Aucune valeur n’est renvoyée ni affichée.', o.trim()); };
  const verifie = async () => { const s = src(); if (s === null) return; const r = await occupe(() => demande({ src: s, sol: E.sol, verif: E.tests, tol: E.tol || 1e-9 }));
    if (r === 'panne' || r.panne) return dit('non', PANNE); if (r === 'long') return dit('non', LONG);
    const [g, a, b, c, d] = r.res;
    if (g === 'juste') dit('oui', `C’est juste : votre programme donne le bon résultat pour les ${a} appels testés.`);
    else if (g === 'absente') dit('non', `Le programme doit définir une fonction nommée ${a}.`);
    else if (g === 'rien') dit('non', `${a} ne renvoie rien. ${/\bprint\b/.test(s) && !/\breturn\b/.test(s) ? 'Il faut utiliser return et non print, qui ne fait qu’afficher.' : 'Il manque sans doute l’instruction return, ou bien elle n’est pas atteinte.'}`);
    else if (g === 'faux') dit('non', `${a} renvoie ${b}, alors que l’on attend ${c}.${/\d,\d/.test(s) && b[0] === '(' ? ' La virgule décimale s’écrit avec un point en Python.' : /\^/.test(s) ? ' Une puissance s’écrit avec ** en Python.' : ''}`);
    else dit('non', erreur([b, c, d], s, a)); };
  B[0].onclick = lance; B[1].onclick = verifie; B[2].onclick = () => { ta.focus(); ta.select(); insere(depart); ta.setSelectionRange(0, 0); so.className = 'so'; so.innerHTML = ''; ap.value = E.essai; ligne(0); };
  ap.addEventListener('keydown', e => { if (e.key === 'Enter') lance(); }); ap.addEventListener('focus', () => { charge(); });
  maj(); z.querySelector('.py').classList.add('ok');
});

/* Un programme à faire tourner à la main */
document.querySelectorAll('.tour').forEach(z => {
  const C = [...z.querySelectorAll('[data-r]')], dit = z.querySelector('.so'), val = s => { const m = s.replace(/\s/g, '').replace(',', '.').replace('−', '-').match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:\/(\d+))?$/); return m ? m[1] / (m[2] || 1) : NaN; };
  C.forEach(c => c.addEventListener('input', () => { c.removeAttribute('aria-invalid'); c.classList.remove('oui'); }));
  z.querySelector('button').onclick = () => { let faux = 0, vides = 0; C.forEach(c => { const v = c.value.trim(), ok = c.tagName === 'SELECT' ? v === c.dataset.r : Math.abs(val(v) - c.dataset.r) < 1e-9; c.classList.toggle('oui', ok); if (ok || !v) c.removeAttribute('aria-invalid'); else c.setAttribute('aria-invalid', 'true'); if (!v) vides++; else if (!ok) faux++; });
    dit.className = 'so ' + (faux || vides ? 'non' : 'oui'); dit.innerHTML = `<p>${faux ? `${faux} réponse${faux > 1 ? 's' : ''} à revoir, en rouge.` : ''}${vides ? ` ${vides} case${vides > 1 ? 's' : ''} à remplir.` : ''}${!faux && !vides ? 'C’est juste.' : ''}</p>`; };
});
document.querySelectorAll('.pyc code').forEach(c => { c.innerHTML = colore(c.textContent); });
}
