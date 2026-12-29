// Page « Automatismes » : douze questions tirées selon les chapitres cochés, réponse vérifiée tout de suite. Banque et vérification : js/automatismes.js
{
const $ = i => document.getElementById(i), A = Automatismes, Z = $('aut'), cl = Z.dataset.classe, B = [...document.querySelectorAll('#chap button[data-c]')];
// Formule longue : la ponctuation entre dans la formule (voir construire.js)
const colle = (t, f) => f && t.length >= 24 ? [t + f.replace(/^(?:&nbsp;|\u00a0| )/, '\\ ').replace(/[;:?!]/g, '\\text{$&}'), ''] : [t, f || ''];
const M = s => s.replace(/\$([^$]+)\$([.,;:?!)]*)/g, (m, t, p) => ([t, p] = colle(t, p)) && `<span class="nb">${katex.renderToString(t, { throwOnError: false, strict: false })}${p}</span>`);
const tire = () => String(1000 + Math.floor(Math.random() * 9000)), SAIT = B.map(b => b.dataset.c);
let S;
// L'adresse garde le numéro et les chapitres : la même adresse redonne la même série
const lit = () => { const h = new URLSearchParams(location.hash.slice(1)); return h.has('serie') ? { num: h.get('serie').replace(/\D/g, '').slice(0, 4) || tire(), chap: (h.get('chapitres') || '').split(',').filter(c => SAIT.includes(c)) } : { num: tire(), chap: [] }; };
function neuf(o) {
  S = { num: S?.num, chap: S?.chap, ...o, i: 0, res: {}, vu: {} }; S.L = A.serie(cl, S.chap, S.num); $('num').value = S.num;
  B.forEach(b => b.setAttribute('aria-pressed', S.chap.includes(b.dataset.c)));
  const tout = S.chap.length === B.length; $('tout').textContent = tout ? 'Tout retirer' : 'Tout ajouter'; dess();
}
const garde = () => { try { history.replaceState(null, '', `#serie=${S.num}${S.chap.length ? '&chapitres=' + S.chap.join(',') : ''}`); } catch {} };
const AIDE = { n: 'Écrivez un nombre, avec une virgule pour les décimales, ou une fraction comme 3/4.', pct: 'Écrivez le pourcentage, par exemple 12 ou 12 %.', cpl: 'Écrivez les deux coordonnées séparées par un point-virgule, par exemple (2 ; −3).', hm: 'Écrivez par exemple 2 h 15.', pui: 'Écrivez la puissance avec le symbole ^, par exemple 2^5 ou 3^(-2).', set: 'Séparez les solutions par un point-virgule. S’il n’y en a pas, écrivez « aucune ».', expr: 'Écrivez x^2 pour x², 3/4 pour une fraction.', int: 'Écrivez par exemple ]−∞;2] ou [−1;3].' };
const TOU = { n: ['/', ',', '-'], pct: [',', '-', '%'], cpl: ['(', ';', ')', '-'], hm: ['h'], pui: ['^', '(', ')', '-'], set: [';', '/', '-', 'aucune'], expr: ['x', '^', '/', '(', ')', '√(', '-'], int: [']-∞;', ';+∞[', '[', ']', ';', 'U', '-'] };
const aide = e => e.rac ? 'Écrivez par exemple √3/2 ou 1/2.' : /mathrm e/.test(e.q) && e.k === 'expr' ? 'Écrivez par exemple 3e^(2x+1).' : AIDE[e.k], touches = e => e.rac ? ['√(', ')', '/', '-', '0', '1'] : /mathrm e/.test(e.q) && e.k === 'expr' ? ['e^(', 'x', ')', '+', '-'] : TOU[e.k];
const score = () => Object.values(S.res).filter(x => x === 1).length;
const ouvre = (i, foc) => { S.i = i; dess(foc); };
function dess(foc, msg) {
  const e = S.L[S.i], fait = S.vu[S.i], faites = Object.keys(S.res).length, reste = S.L.findIndex((_, i) => i > S.i && S.res[i] === undefined), suite = reste >= 0 ? reste : S.L.findIndex((_, i) => i !== S.i && S.res[i] === undefined);
  Z.innerHTML = `<div class="pts" role="group" aria-label="Les douze questions">${S.L.map((_, i) => `<button data-i="${i}" class="${S.res[i] === 1 ? 'j' : S.res[i] === 0 ? 'f' : ''}" ${i === S.i ? 'aria-current="true"' : ''} aria-label="Question ${i + 1}${S.res[i] === 1 ? ', réussie' : S.res[i] === 0 ? ', à revoir' : ''}">${i + 1}</button>`).join('')}</div>
  <p class="cons">${A.RUB[e.rub]}</p><p class="enq">${M(e.q)}</p>${e.fig ? `<div class="figq">${M(e.fig)}</div>` : ''}
  ${e.k === 'ch' ? `<div class="chx${e.L.some(x => x.includes('tsg')) ? ' lar' : ''}" role="group" aria-label="Réponses proposées">${e.L.map((x, i) => `<button data-v="${i}" ${fait ? 'disabled' : ''} class="${fait && i === e.v ? 'bon' : ''}">${M(x)}</button>`).join('')}</div>` : fait ? '' : `<form class="rep" id="frep"><label class="sr" for="rep">Votre réponse</label><input id="rep" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Votre réponse"><button class="p">Vérifier</button></form><div class="tou">${touches(e).map(t => `<button type="button" data-k="${t}">${t}</button>`).join('')}</div><p class="aide">${aide(e)}</p>`}
  <p class="msg" id="msg" role="status"></p>${fait ? `<div class="cor"><p>${M(e.et)}</p>${e.k === 'ch' ? '' : `<p class="m">Réponse : ${M(A.reponse(e))}</p>`}</div>` : ''}
  <div class="sui">${fait ? '' : '<button id="bvoir">Voir le corrigé</button>'}${suite >= 0 ? `<button id="bsuiv" class="${fait ? 'p' : ''}">Question suivante</button>` : ''}${faites === S.L.length ? `<button id="bre" class="${fait ? 'p' : ''}">Nouvelle série</button>` : ''}</div>`;
  $('sco').textContent = `${score()} juste${score() > 1 ? 's' : ''} sur ${S.L.length}`;
  if (msg) { $('msg').textContent = msg[0]; $('msg').className = 'msg ' + msg[1]; }
  Z.querySelectorAll('[data-i]').forEach(b => b.onclick = () => ouvre(+b.dataset.i, true));
  const juge = t => { const c = A.check(e, t), i = S.i; if (c.ok) { S.res[i] ??= 1; S.vu[i] = 1; } else if (c.ok === false && !c.presque) { S.res[i] ??= 0; if (e.k === 'ch') S.vu[i] = 1; } dess(false, c.ok ? ['Juste !', 'ok'] : [c.msg, 'ko']); return c; }, suivre = () => ($('bsuiv') || $('bre'))?.focus({ preventScroll: true });
  if (!fait) {
    Z.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { juge(b.dataset.v); suivre(); });
    const inp = $('rep');
    if (inp) {
      Z.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { inp.setRangeText(b.dataset.k, inp.selectionStart, inp.selectionEnd, 'end'); inp.focus(); });
      $('frep').onsubmit = x => { x.preventDefault(); const t = inp.value; if (juge(t).ok) suivre(); else { $('rep').value = t; $('rep').focus({ preventScroll: true }); } };
      if (foc) inp.focus({ preventScroll: true });
    }
    $('bvoir').onclick = () => { S.vu[S.i] = 1; S.res[S.i] ??= 0; dess(); suivre(); };
  }
  if ($('bsuiv')) $('bsuiv').onclick = () => ouvre(suite, true);
  if ($('bre')) $('bre').onclick = () => $('nouv').click();
}
B.forEach(b => b.onclick = () => { const c = b.dataset.c; neuf({ chap: S.chap.includes(c) ? S.chap.filter(x => x !== c) : SAIT.filter(x => x === c || S.chap.includes(x)) }); garde(); });
$('tout').onclick = () => { neuf({ chap: S.chap.length === B.length ? [] : SAIT }); garde(); };
$('num').onchange = () => { neuf({ num: $('num').value.replace(/\D/g, '') || tire() }); garde(); };
$('nouv').onclick = () => { neuf({ num: tire() }); garde(); };
addEventListener('hashchange', () => { if (/serie=/.test(location.hash)) neuf(lit()); });
neuf(lit());
}
