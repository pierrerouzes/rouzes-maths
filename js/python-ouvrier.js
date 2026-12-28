// Exécute les programmes des élèves dans un fil séparé, pour qu'une boucle sans fin ne bloque pas la page (js/python.js arrête alors ce fil).
// L'interpréteur est MicroPython, servi par le site : rien n'est envoyé ni chargé ailleurs.
import { loadMicroPython } from '../micropython-1.29/micropython.mjs';
const MAX = 20000, dec = new TextDecoder();
let morceaux = [], taille = 0;
const stdout = o => { if (taille < MAX) morceaux.push(o.slice()); taille += o.length; };
const lu = () => { const t = new Uint8Array(morceaux.reduce((a, m) => a + m.length, 0)); let i = 0; for (const m of morceaux) { t.set(m, i); i += m.length; } const s = dec.decode(t) + (taille >= MAX ? '\n…' : ''); morceaux = []; taille = 0; return s; };
const PRELUDE = `
import sys, io, math
def _module():
    class M: pass
    for n in dir(math):
        if n[0] != '_': setattr(M, n, getattr(math, n))
    def comb(n, k):
        if n < 0 or k < 0: raise ValueError('math domain error')
        if k > n: return 0
        c = 1
        for i in range(min(k, n - k)): c = c*(n - i)//(i + 1)
        return c
    def factorial(n):
        if n < 0: raise ValueError('math domain error')
        f = 1
        for i in range(2, n + 1): f = f*i
        return f
    M.comb = comb
    M.factorial = factorial
    sys.modules['math'] = M
_module()
def _trace(e):
    b = io.StringIO()
    sys.print_exception(e, b)
    return b.getvalue()
def _lance(src, appel):
    g = {'__name__': '__main__'}
    try:
        exec(compile(src, 'programme', 'exec'), g)
    except BaseException as e:
        return ['programme', type(e).__name__, str(e), _trace(e)]
    if not appel.strip(): return None
    try:
        try: c = compile(appel, 'appel', 'eval')
        except SyntaxError: c = None
        if c is None: exec(compile(appel, 'appel', 'exec'), g)
        else:
            v = eval(c, g)
            if v is not None: print(repr(v))
    except BaseException as e:
        return ['appel', type(e).__name__, str(e), _trace(e)]
def _proche(a, b, tol):
    if isinstance(b, tuple):
        return isinstance(a, (tuple, list)) and len(a) == len(b) and all(_proche(x, y, tol) for x, y in zip(a, b))
    if not isinstance(a, (int, float)): return False
    return abs(a - b) <= tol*max(1, abs(b))
def _verifie(src, sol, tests, tol):
    g = {'__name__': '__main__'}
    h = {'__name__': '__main__'}
    exec(sol, h)
    try:
        exec(compile(src, 'programme', 'exec'), g)
    except BaseException as e:
        return ['erreur', 'programme', type(e).__name__, str(e), _trace(e)]
    for nom, args in tests:
        dit = nom + '(' + ', '.join([repr(x) for x in args]) + ')'
        if not callable(g.get(nom)): return ['absente', nom]
        try:
            v = g[nom](*args)
        except BaseException as e:
            return ['erreur', dit, type(e).__name__, str(e), _trace(e)]
        w = h[nom](*args)
        if v is None: return ['rien', dit]
        if not _proche(v, w, tol): return ['faux', dit, repr(v), repr(w)]
    return ['juste', len(tests)]
`;
let mp;
const pret = (async () => { mp = await loadMicroPython({ heapsize: 16 * 1024 * 1024, linebuffer: false, stdout }); mp.runPython(PRELUDE); lu(); postMessage({ pret: true }); })().catch(e => postMessage({ panne: String(e) }));
onmessage = async ({ data: d }) => {
  await pret; if (!mp) return;
  mp.globals.set('_d', JSON.stringify(d));
  let res = null;
  try {
    mp.runPython(d.verif ? "import json\n_d = json.loads(_d)\n_r = json.dumps(_verifie(_d['src'], _d['sol'], _d['verif'], _d['tol']))" : "import json\n_d = json.loads(_d)\n_r = json.dumps(_lance(_d['src'], _d['appel']))");
    res = JSON.parse(mp.globals.get('_r'));
  } catch (e) { return postMessage({ n: d.n, panne: String(e), sortie: lu() }); }
  postMessage({ n: d.n, res, sortie: lu() });
};
