// Simulations des pages de cours, écrites avec ChatGPT (27/12/2026). Textes dans contenu/simulations.json ; pages concernées : OUSIM dans construire.js

const Simulations = (() => {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const H = 340;
  let serial = 0;

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const formats = new Map();

  /* ================================================================
     OUTILS COMMUNS
     ================================================================ */

  function num(x, digits = 3) {
    if (!Number.isFinite(x)) return "non défini";
    if (Object.is(x, -0)) x = 0;

    if (!formats.has(digits)) {
      formats.set(digits, new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: digits
      }));
    }

    return formats.get(digits).format(x).replace(/-/g, "−");
  }

  // Notation scientifique pour éviter d'afficher 0 à la place
  // d'une quantité strictement positive mais très petite.
  function precise(x, digits = 6) {
    if (Number.isFinite(x) && x !== 0 &&
        (Math.abs(x) < 10 ** -digits || Math.abs(x) >= 1e7)) {
      const [m, e] = x.toExponential(3).split("e");

      return num(Number(m), 3) +
        "\u00a0×\u00a010^" + num(Number(e), 0);
    }

    return num(x, digits);
  }

  const pct = x => precise(100 * x, 2) + "\u00a0%";

  // Un nombre dans une phrase, en formule ; un nombre non défini reste un mot.
  const dol = t => /\d/.test(t) ? "$" + t + "$" : t;

  function html(tag, cls, content) {
    const e = document.createElement(tag);

    if (cls) e.className = cls;
    if (content !== undefined) e.textContent = content;

    return e;
  }

  function svgNode(parent, tag, attrs = {}, cls = "", content) {
    const e = document.createElementNS(NS, tag);

    for (const [k, v] of Object.entries(attrs)) {
      e.setAttribute(k, v);
    }

    if (cls) e.setAttribute("class", cls);
    if (content !== undefined) e.textContent = content;

    parent.append(e);
    return e;
  }

  const line = (p, x1, y1, x2, y2, c) =>
    svgNode(p, "line", { x1, y1, x2, y2 }, c);

  const rect = (p, x, y, width, height, c) =>
    svgNode(p, "rect", { x, y, width, height }, c);

  const dot = (p, cx, cy, r, c) =>
    svgNode(p, "circle", { cx, cy, r }, c);

  const label = (p, x, y, t, c = "", anchor = "middle") =>
    svgNode(p, "text", { x, y, "text-anchor": anchor }, c, t);

  // Structure commune : commandes, SVG, résultat textuel.
  function panel(el, title) {
    el.replaceChildren();

    const controls = html("div", "sim-controls");
    const frame = html("div", "sim-frame");

    const svg = svgNode(frame, "svg", {
      role: "img",
      "aria-label": title,
      width: "100%",
      height: H
    }, "sim-svg");

    const status = html("p", "dit");
    status.setAttribute("role", "status");
    status.setAttribute("aria-atomic", "true");

    el.append(controls, frame, status);

    // Identifiant SVG unique, même si plusieurs simulations
    // figurent sur une même page.
    let id;

    do {
      id = "rouzes-sim-clip-" + (++serial);
    } while (document.getElementById(id));

    let render, w;

    function redraw() {
      if (!render) return;

      w = clamp(frame.clientWidth || 280, 280, 900);

      svg.setAttribute("viewBox", "0 0 " + w + " " + H);
      svg.replaceChildren();
      render(w);
    }

    return {
      controls,
      svg,
      id,
      redraw,

      say(t) {
        Formules.ecrit(status, t);
      },

      start(fn) {
        render = fn;
        redraw();

        if (typeof ResizeObserver === "function") {
          const observer = new ResizeObserver(() => {
            if (clamp(frame.clientWidth || 280, 280, 900) !== w) {
              redraw();
            }
          });

          observer.observe(frame);
        } else {
          window.addEventListener("resize", redraw);
        }
      }
    };
  }

  function range(
    parent, name, min, max, step, initial, format, change,
    accessibleName = name
  ) {
    const lab = html("label");
    const input = html("input");

    input.type = "range";
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = initial;
    input.setAttribute("aria-label", accessibleName);

    const out = html("output");
    out.setAttribute("aria-live", "off");

    const nom = html("span");
    Formules.ecrit(nom, name);
    lab.append(nom, input, out);
    parent.append(lab);

    function sync() {
      const t = format(Number(input.value));
      Formules.note(out, t);
      input.setAttribute("aria-valuetext", t);
    }

    input.addEventListener("input", () => {
      sync();
      change();
    });

    sync();

    return {
      get value() {
        return Number(input.value);
      },

      set(v) {
        const a = Number(input.min);
        const b = Number(input.max);
        const delta = Number(input.step);

        const snapped =
          a + Math.round((clamp(v, a, b) - a) / delta) * delta;

        input.value = Number(clamp(snapped, a, b).toFixed(10));
        sync();
      },

      bounds(a, b) {
        const v = Number(input.value);

        input.min = a;
        input.max = b;
        input.value = clamp(v, a, b);

        sync();
      }
    };
  }

  // Choix entre des formules : des boutons, car un menu déroulant
  // ne peut pas afficher de formule composée.
  function formulas(parent, name, items, change) {
    const group = html("div", "sim-formules");
    const boxes = html("div");

    group.setAttribute("role", "group");
    group.setAttribute("aria-label", name);

    const state = { value: items[0][0] };

    const buttons = items.map(([value, title]) => {
      const b = html("button");

      b.type = "button";
      Formules.ecrit(b, title);
      b.setAttribute("aria-pressed", value === state.value);

      b.addEventListener("click", () => {
        if (state.value === value) return;

        state.value = value;
        buttons.forEach(o => o.setAttribute("aria-pressed", o === b));
        change();
      });

      boxes.append(b);
      return b;
    });

    group.append(html("span", "", name), boxes);
    parent.append(group);

    return state;
  }

  function choice(parent, name, items, change) {
    const lab = html("label", "sim-choice");
    const select = html("select");

    for (const [value, title] of items) {
      const opt = html("option", "", title);
      opt.value = value;
      select.append(opt);
    }

    lab.append(html("span", "", name), select);
    parent.append(lab);

    select.addEventListener("change", change);

    return select;
  }

  function button(parent, title, action) {
    const b = html("button", "bt", title);

    b.type = "button";
    b.addEventListener("click", action);
    parent.append(b);

    return b;
  }

  // Graduations décimales ou entières, espacées en fonction
  // de la largeur disponible.
  function ticks(a, b, count, integer = false) {
    const raw = (b - a) / Math.max(1, count - 1);
    const power = 10 ** Math.floor(Math.log10(raw));

    const steps = integer
      ? [1, 2, 5, 10]
      : [1, 2, 2.5, 5, 10];

    let step = (
      steps.find(v => v * power >= raw * (1 - 1e-12)) || 10
    ) * power;

    if (integer) step = Math.max(1, step);

    const result = [];

    for (let k = Math.ceil(a / step - 1e-10);
         k <= Math.floor(b / step + 1e-10);
         k++) {
      result.push(k * step);
    }

    return result;
  }

  // Repère et transformations coordonnées mathématiques / SVG.
  // Les éléments tracés dans g sont découpés à la fenêtre du repère.
  function graph(ui, w, xmin, xmax, ymin, ymax, options = {}) {
    const left = 60;
    const right = w - 20;
    const top = 16;
    const bottom = H - 38;

    const X = x =>
      left + (x - xmin) / (xmax - xmin) * (right - left);

    const Y = y =>
      bottom - (y - ymin) / (ymax - ymin) * (bottom - top);

    const invX = u =>
      xmin + (u - left) / (right - left) * (xmax - xmin);

    const invY = v =>
      ymin + (bottom - v) / (bottom - top) * (ymax - ymin);

    const inside = (x, y) =>
      x >= xmin && x <= xmax && y >= ymin && y <= ymax;

    const svg = ui.svg;

    const xt = ticks(
      xmin, xmax,
      Math.max(2, Math.floor((right - left) / 53) + 1),
      options.integerX
    );

    const yt = ticks(ymin, ymax, 6);

    for (const x of xt) {
      line(svg, X(x), top, X(x), bottom, "sim-grid");
      label(svg, X(x), bottom + 21, num(x, 4), "sim-tick");
    }

    for (const y of yt) {
      line(svg, left, Y(y), right, Y(y), "sim-grid");
      label(svg, left - 7, Y(y), num(y, 4), "sim-tick", "end");
    }

    rect(svg, left, top, right - left, bottom - top, "sim-border");

    if (xmin <= 0 && xmax >= 0) {
      line(svg, X(0), top, X(0), bottom, "sim-axis");
    }

    if (ymin <= 0 && ymax >= 0) {
      line(svg, left, Y(0), right, Y(0), "sim-axis");
    }

    const defs = svgNode(svg, "defs");
    const clip = svgNode(defs, "clipPath", { id: ui.id });

    rect(clip, left, top, right - left, bottom - top);

    const g = svgNode(svg, "g", {
      "clip-path": "url(#" + ui.id + ")"
    });

    return {
      g, X, Y, invX, invY, inside,
      left, right, top, bottom,
      xmin, xmax, ymin, ymax
    };
  }

  function curve(p, f, cls, samples = 720) {
    const parts = [];
    let started = false;

    for (let i = 0; i <= samples; i++) {
      const x = p.xmin + (p.xmax - p.xmin) * i / samples;
      const y = f(x);

      if (!Number.isFinite(y)) {
        started = false;
        continue;
      }

      parts.push(
        (started ? "L" : "M") + p.X(x) + "," + p.Y(y)
      );

      started = true;
    }

    svgNode(p.g, "path", { d: parts.join(" ") }, cls);
  }

  function segment(p, x1, y1, x2, y2, cls) {
    line(p.g, p.X(x1), p.Y(y1), p.X(x2), p.Y(y2), cls);
  }

  // Zone de saisie transparente, plus grande que le point visible.
  function handle(ui, p, x, y, key) {
    const e = dot(ui.svg, p.X(x), p.Y(y), 15, "sim-hit");

    e.dataset.handle = key;
    e.setAttribute("aria-hidden", "true");
  }

  // La capture du pointeur se fait sur le SVG lui-même,
  // qui reste en place pendant les redessins.
  function draggable(ui, move) {
    const svg = ui.svg;
    let active = null;

    svg.addEventListener("pointerdown", e => {
      const h = e.target.closest("[data-handle]");

      if (!h || active || e.button !== 0) return;

      active = {
        key: h.dataset.handle,
        pointerId: e.pointerId
      };

      svg.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    svg.addEventListener("pointermove", e => {
      if (!active || e.pointerId !== active.pointerId) return;

      const matrix = svg.getScreenCTM();
      if (!matrix) return;

      const pt = svg.createSVGPoint();

      pt.x = e.clientX;
      pt.y = e.clientY;

      const q = pt.matrixTransform(matrix.inverse());

      move(active.key, q.x, q.y);
    });

    for (const type of [
      "pointerup", "pointercancel", "lostpointercapture"
    ]) {
      svg.addEventListener(type, e => {
        if (active && e.pointerId === active.pointerId) {
          active = null;
        }
      });
    }
  }

  // Placement des annotations dans le repère, sans recouvrir
  // les autres annotations ou les points réservés.
  // Si aucune position ne convient, le libellé est omis :
  // les curseurs et la zone textuelle identifient les points.
  function annotate(
    ui, p, occupied, x, y, content, cls = "sim-annotation"
  ) {
    const u = p.X(x);
    const v = p.Y(y);

    const t = label(ui.svg, 0, 0, "", cls + " sim-math", "start");
    t.innerHTML = Formules.svg(content);
    const width = Math.ceil(t.getComputedTextLength()) + 4;
    const height = 20;

    const candidates = [
      [u + 12, v - 24],
      [u - width - 12, v - 24],
      [u + 12, v + 5],
      [u - width - 12, v + 5],
      [u - width / 2, v - 35],
      [u - width / 2, v + 16]
    ];

    for (const [a, b] of candidates) {
      if (a < p.left || a + width > p.right ||
          b < p.top || b + height > p.bottom) {
        continue;
      }

      if (occupied.some(o =>
        a < o.x + o.w && a + width > o.x &&
        b < o.y + o.h && b + height > o.y
      )) {
        continue;
      }

      t.setAttribute("x", a + 2);
      t.setAttribute("y", b + height / 2);

      occupied.push({ x: a, y: b, w: width, h: height });
      return;
    }

    t.remove();
  }

  /* ================================================================
     CALCULS NUMÉRIQUES
     ================================================================ */

  // Loi binomiale : calcul relatif à un mode, puis normalisation.
  // On évite les factorielles et le calcul initial de (1-p)^n,
  // qui peut être extrêmement petit.
  function masses(n, p) {
    const a = Array(n + 1).fill(0);

    if (p === 0) {
      a[0] = 1;
      return a;
    }

    if (p === 1) {
      a[n] = 1;
      return a;
    }

    const m = clamp(Math.floor((n + 1) * p), 0, n);

    a[m] = 1;

    for (let k = m; k > 0; k--) {
      a[k - 1] = a[k] * k / (n - k + 1) * (1 - p) / p;
    }

    for (let k = m; k < n; k++) {
      a[k + 1] = a[k] * (n - k) / (k + 1) * p / (1 - p);
    }

    const z = sum(a);

    return a.map(v => v / z);
  }

  // Régression de y en x : calcul à partir des valeurs centrées.
  function fit(points) {
    const n = points.length;

    const mx = sum(points.map(p => p[0])) / n;
    const my = sum(points.map(p => p[1])) / n;

    let xx = 0;
    let yy = 0;
    let xy = 0;

    for (const [x, y] of points) {
      xx += (x - mx) ** 2;
      yy += (y - my) ** 2;
      xy += (x - mx) * (y - my);
    }

    if (xx === 0) return null;

    const a = xy / xx;

    return {
      a,
      b: my - a * mx,
      r: yy === 0
        ? NaN
        : clamp(xy / Math.sqrt(xx * yy), -1, 1)
    };
  }

  /* ================================================================
     LES SIX SIMULATIONS
     ================================================================ */

  return {

    /* --------------------------------------------------------------
       1. LOI BINOMIALE
       -------------------------------------------------------------- */

    binomiale(el) {
      const ui = panel(el, "Histogramme de la loi binomiale");

      const n = range(
        ui.controls, "$n$", 1, 100, 1, 20,
        v => num(v, 0),
        () => {
          k.bounds(0, n.value);
          ui.redraw();
        },
        "Nombre d’épreuves"
      );

      const p = range(
        ui.controls, "$p$", 0, 1, 0.01, 0.5,
        v => num(v, 2), ui.redraw, "Probabilité de succès"
      );

      const k = range(
        ui.controls, "$k$", 0, n.value, 1, 10,
        v => num(v, 0), ui.redraw, "Seuil"
      );

      const op = choice(ui.controls, "Événement", [
        ["eq", "Exactement"],
        ["ge", "Au moins"],
        ["le", "Au plus"]
      ], ui.redraw);

      ui.start(w => {
        const N = n.value;
        const P = p.value;
        const K = k.value;

        const a = masses(N, P);

        const selected = i =>
          op.value === "eq" ? i === K :
          op.value === "ge" ? i >= K :
          i <= K;

        // Somme directe des probabilités sélectionnées.
        // On évite les soustractions de deux nombres proches de 1.
        const probability = clamp(
          sum(a.filter((_, i) => selected(i))), 0, 1
        );

        const g = graph(
          ui, w, -0.5, N + 0.5, 0,
          Math.min(1, 1.12 * Math.max(...a)),
          { integerX: true }
        );

        a.forEach((v, i) => {
          const x = g.X(i - 0.44);
          const y = g.Y(v);

          rect(
            g.g, x, y,
            g.X(i + 0.44) - x,
            g.Y(0) - y,
            selected(i) ? "sim-bar-important" : "sim-bar"
          );
        });

        const event =
          op.value === "eq" ? "exactement" :
          op.value === "ge" ? "au moins" :
          "au plus";

        ui.say(
          "La probabilité d’obtenir " + event + " " +
          dol(num(K, 0)) + " succès est d’environ " +
          dol(pct(probability)) + ".\n" +
          "L’espérance est " + dol(num(N * P, 4)) +
          " et l’écart type vaut environ " +
          dol(num(Math.sqrt(N * P * (1 - P)), 4)) + "."
        );
      });
    },

    /* --------------------------------------------------------------
       2. DÉTECTEUR ET PROBABILITÉS CONDITIONNELLES
       -------------------------------------------------------------- */

    detecteur(el) {
      const ui = panel(el, "Effectifs attendus pour dix mille pièces");

      const d = range(
        ui.controls, "Défauts", 0.1, 20, 0.1, 1,
        v => num(v, 1) + "\u00a0%", ui.redraw,
        "Proportion de pièces défectueuses"
      );

      const s = range(
        ui.controls, "Sensibilité", 50, 100, 1, 95,
        v => num(v, 0) + "\u00a0%", ui.redraw
      );

      const f = range(
        ui.controls, "Fausses alertes", 0, 20, 0.1, 5,
        v => num(v, 1) + "\u00a0%", ui.redraw,
        "Taux de fausses alertes"
      );

      ui.start(w => {
        const N = 10000;
        const D = N * d.value / 100;
        const S = N - D;

        // Effectifs attendus, éventuellement non entiers.
        const tp = D * s.value / 100;
        const fn = D - tp;
        const fp = S * f.value / 100;
        const tn = S - fp;

        const rows = [
          ["Vrais positifs", tp, "sim-bar-important"],
          ["Faux négatifs", fn, "sim-bar-muted"],
          ["Faux positifs", fp, "sim-bar"],
          ["Vrais négatifs", tn, "sim-bar-muted"]
        ];

        label(
          ui.svg, 14, 17,
          "Échelle : " + num(N, 0) + " pièces",
          "sim-tick", "start"
        );

        rows.forEach(([name, count, c], i) => {
          const y = 52 + i * 77;

          label(ui.svg, 14, y, name, "sim-annotation", "start");

          label(
            ui.svg, w - 14, y,
            num(count, 2), "sim-annotation", "end"
          );

          rect(ui.svg, 14, y + 16, w - 28, 25, "sim-track");

          if (count > 0) {
            rect(ui.svg, 14, y + 16, (w - 28) * count / N, 25, c);
          }
        });

        const flagged = tp + fp;

        // Le cas flagged = 0 est impossible avec les bornes
        // actuelles de d et de la sensibilité, mais reste traité.
        const msg = flagged === 0
          ? "Aucune pièce n’est signalée : la probabilité conditionnelle n’est pas définie."
          : "La probabilité qu’une pièce signalée soit défectueuse vaut environ "
            + dol(pct(tp / flagged)) + ".";

        ui.say(
          "Sur " + dol(num(N, 0)) + " pièces, on attend " +
          dol(num(tp, 2)) + " pièces défectueuses signalées, " +
          dol(num(fn, 2)) + " défectueuses non signalées, " +
          dol(num(fp, 2)) + " saines signalées et " +
          dol(num(tn, 2)) + " saines non signalées.\n" +
          "Soit " + dol(num(flagged, 2)) +
          " pièces signalées en moyenne. " + msg
        );
      });
    },

    /* --------------------------------------------------------------
       3. RÉGRESSION LINÉAIRE
       -------------------------------------------------------------- */

    regression(el) {
      const ui = panel(
        el, "Nuage de points et droites des moindres carrés"
      );

      // Les dix abscisses fixes sont distinctes : leur variance
      // reste strictement positive, quelle que soit la position
      // du point supplémentaire.
      const base = [
        [-5, -3.8],
        [-4, -2.1],
        [-3, -2.6],
        [-2, -0.4],
        [-1, -1.2],
        [0, 0.7],
        [1, 1.9],
        [2, 1.2],
        [3, 3.8],
        [5, 4.4]
      ];

      const without = fit(base);

      const x = range(
        ui.controls, "$x$", -12, 12, 0.1, 7,
        v => num(v, 1), ui.redraw,
        "Abscisse du point grenat"
      );

      const y = range(
        ui.controls, "$y$", -12, 12, 0.1, -6,
        v => num(v, 1), ui.redraw,
        "Ordonnée du point grenat"
      );

      let g;

      draggable(ui, (_, u, v) => {
        x.set(clamp(g.invX(u), -12, 12));
        y.set(clamp(g.invY(v), -12, 12));

        ui.redraw();
      });

      function describe(f) {
        return f
          ? "pente " + dol(precise(f.a, 4)) +
            ", ordonnée à l’origine " + dol(precise(f.b, 4)) +
            ", coefficient de corrélation " + dol(precise(f.r, 4)) + "."
          : "droite non définie.";
      }

      ui.start(w => {
        // Fenêtre fixe pour que le repère ne change pas
        // pendant le déplacement du point.
        g = graph(ui, w, -13, 13, -13, 13);

        const withPoint = fit([...base, [x.value, y.value]]);

        for (const [f, c] of [
          [without, "sim-dashed"],
          [withPoint, "sim-important-line"]
        ]) {
          if (f) {
            segment(
              g,
              g.xmin, f.a * g.xmin + f.b,
              g.xmax, f.a * g.xmax + f.b,
              c
            );
          }
        }

        base.forEach(([a, b]) => {
          dot(g.g, g.X(a), g.Y(b), 4.5, "sim-point");
        });

        dot(
          g.g, g.X(x.value), g.Y(y.value),
          6, "sim-point-important"
        );

        handle(ui, g, x.value, y.value, "outlier");

        ui.say(
          "Sans le point grenat (pointillés) : " +
          describe(without) + "\n" +
          "Avec le point grenat (trait plein) : " +
          describe(withPoint)
        );
      });
    },

    /* --------------------------------------------------------------
       4. CONVERGENCE DE SUITES DE FONCTIONS
       -------------------------------------------------------------- */

    convergence(el) {
      const ui = panel(
        el, "Suite de fonctions, limite simple et bande de tolérance"
      );

      const type = formulas(ui.controls, "Suite", [
        ["power", "$f_n(x)=x^n$"],
        ["bump", "$f_n(x)=nx\\,\\mathrm e^{-nx}$"],
        ["sin", "$f_n(x)=\\dfrac{\\sin(nx)}{n}$"]
      ], ui.redraw);

      const n = range(
        ui.controls, "$n$", 1, 60, 1, 6,
        v => num(v, 0), ui.redraw, "Rang"
      );

      const x = range(
        ui.controls, "$x$", 0, 1, 0.001, 0.7,
        v => num(v, 3), ui.redraw, "Abscisse fixée"
      );

      const eps = range(
        ui.controls, "$\\varepsilon$", 0.01, 0.5, 0.01, 0.1,
        v => num(v, 2), ui.redraw, "Tolérance"
      );

      let g;

      draggable(ui, (_, u) => {
        x.set(clamp(g.invX(u), 0, 1));
        ui.redraw();
      });

      ui.start(w => {
        const N = n.value;
        const X = x.value;
        const E = eps.value;

        const power = type.value === "power";

        const f = power
          ? t => t ** N
          : type.value === "bump"
            ? t => N * t * Math.exp(-N * t)
            : t => Math.sin(N * t) / N;

        const limit = t => power && t === 1 ? 1 : 0;

        g = graph(ui, w, 0, 1, -1.1, 1.6);

        // Bande de tolérance : |y - f(x)| <= epsilon,
        // où f désigne ici la limite simple.
        rect(
          g.g,
          g.X(0), g.Y(E),
          g.X(1) - g.X(0),
          g.Y(-E) - g.Y(E),
          "sim-band"
        );

        segment(g, 0, 0, 1, 0, "sim-dashed");

        if (power) {
          // En x = 1, la limite vaut 1 et non 0.
          segment(g, 1, 1 - E, 1, 1 + E, "sim-limit-edge");

          dot(ui.svg, g.X(1), g.Y(1), 4.5, "sim-point");
        }

        curve(g, f, "sim-curve");

        // Cercle ouvert : la limite simple n'est pas nulle en 1.
        if (power) {
          dot(ui.svg, g.X(1), g.Y(0), 5, "sim-open");
        }

        const fx = f(X);
        const lx = limit(X);

        segment(g, X, lx, X, fx, "sim-important-line");

        dot(ui.svg, g.X(X), g.Y(lx), 4, "sim-open");
        dot(ui.svg, g.X(X), g.Y(fx), 6, "sim-point-important");

        handle(ui, g, X, fx, "x");

        // Borne supérieure calculée par les formules exactes,
        // jamais par échantillonnage de la courbe.
        const sup = power
          ? "$1$, non atteinte"
          : type.value === "bump"
            ? "$\\dfrac{1}{\\mathrm e}\\approx" + num(1 / Math.E, 6) +
              "$, atteinte en $x=\\dfrac1n$"
            : N === 1
              ? "$\\sin(1)\\approx" + num(Math.sin(1), 6) +
                "$, atteinte en $x=1$"
              : "$\\dfrac1n=\\dfrac{1}{" + num(N, 0) +
                "}$, atteinte en $x=\\dfrac{\\pi}{2n}$";

        ui.say(
          "Pour $x=" + num(X, 3) + "$ et $n=" + num(N, 0) +
          "$, la valeur de $f_n(x)$ est " + dol(precise(fx)) +
          ", sa limite simple en ce point est " + dol(num(lx, 0)) +
          " et l’écart vaut " + dol(precise(Math.abs(fx - lx))) + ".\n" +
          "La borne supérieure de l’écart sur $[0\\,;1]$ est " +
          sup + ".\n" +
          (power
            ? "La limite simple vaut $0$ sur $[0\\,;1[$ et $1$ en $1$. En $x=1$, seule la bande centrée en $1$ est à considérer. "
            : "La limite simple est la fonction nulle. ") +
          "La bande correspond à une tolérance $\\varepsilon=" +
          num(E, 2) +
          "$ de part et d’autre de la limite (en pointillés)."
        );
      });
    },

    /* --------------------------------------------------------------
       5. MÉTHODE DE NEWTON
       -------------------------------------------------------------- */

    newton(el) {
      const ui = panel(
        el, "Construction des itérés de la méthode de Newton"
      );

      const models = {
        square: {
          f: x => x * x - 2,
          df: x => 2 * x,
          x: [-3.2, 3.2],
          y: [-3, 9],
          range: [-3, 3],
          start: 2
        },

        cubic: {
          f: x => x * x * x - 2 * x + 2,
          df: x => 3 * x * x - 2,
          x: [-2.1, 2.1],
          y: [-4, 8],
          range: [-2, 2],
          start: 0
        },

        atan: {
          f: x => Math.atan(x),
          df: x => 1 / (1 + x * x),
          x: [-5, 5],
          y: [-1.6, 1.6],
          range: [-4.5, 4.5],
          start: 2
        }
      };

      let model = models.square;
      let values = [model.start];
      let stop = "";
      let horizontal = false;

      const type = formulas(ui.controls, "Fonction", [
        ["square", "$f(x)=x^2-2$"],
        ["cubic", "$f(x)=x^3-2x+2$"],
        ["atan", "$f(x)=\\arctan(x)$"]
      ], () => {
        model = models[type.value];

        x0.bounds(...model.range);
        x0.set(model.start);

        reset();
      });

      const x0 = range(
        ui.controls, "$x_0$", ...model.range, 0.01, model.start,
        v => num(v, 2), reset, "Point de départ"
      );

      const buttons = html("div", "sim-buttons");
      ui.controls.append(buttons);

      const next = button(buttons, "Étape suivante", step);
      button(buttons, "Recommencer", reset);

      function reset() {
        values = [x0.value];
        stop = "";
        horizontal = false;

        ui.redraw();
      }

      const inWindow = x =>
        x >= model.x[0] && x <= model.x[1];

      function step() {
        if (stop) return;

        const x = values[values.length - 1];
        const y = model.f(x);
        const d = model.df(x);

        if (y === 0) {
          stop = "Le calcul donne $f(x)=0$ : on s’arrête.";
        } else if (d === 0) {
          horizontal = true;

          stop = "La dérivée est nulle : la tangente est horizontale et l’itéré suivant n’est pas défini.";
        } else {
          const z = x - y / d;

          if (!Number.isFinite(z)) {
            stop = "Le calcul dépasse les capacités numériques.";
          } else {
            const previous = values.indexOf(z);

            values.push(z);

            if (!inWindow(z)) {
              stop = "Le nouvel itéré sort de la fenêtre. Le tracé s’arrête ; cela ne prouve pas à lui seul la divergence.";
            } else if (z === x) {
              stop = "Deux itérés successifs sont indiscernables à la précision du calcul.";
            } else if (previous !== -1) {
              const period = values.length - 1 - previous;

              stop = type.value === "cubic" &&
                (z === 0 || z === 1) && period === 2
                  ? "On a atteint le cycle de période $2$ : $0\\to1\\to0$."
                  : "Les valeurs calculées se répètent avec une période de " +
                    dol(num(period, 0)) + " étapes.";
            } else if (values.length >= 31) {
              // Limite volontaire pour garder la construction lisible.
              stop = "Trente étapes ont été effectuées. Recommence pour choisir un autre départ.";
            }
          }
        }

        ui.redraw();
      }

      ui.start(w => {
        const g = graph(ui, w, ...model.x, ...model.y);

        curve(g, model.f, "sim-curve");

        for (let i = 0; i < values.length - 1; i++) {
          const a = values[i];
          const b = values[i + 1];

          // Si l'intersection avec l'axe est hors fenêtre,
          // on prolonge la tangente jusqu'au bord seulement.
          const end = clamp(b, g.xmin, g.xmax);

          const cls = i === values.length - 2
            ? "sim-important-line"
            : "sim-step";

          segment(
            g,
            a, model.f(a),
            end,
            inWindow(b)
              ? 0
              : model.f(a) + model.df(a) * (end - a),
            cls
          );

          if (inWindow(b)) {
            segment(g, b, 0, b, model.f(b), "sim-dashed");
          }
        }

        const current = values[values.length - 1];

        if (horizontal) {
          segment(
            g,
            g.xmin, model.f(current),
            g.xmax, model.f(current),
            "sim-important-line"
          );
        }

        if (inWindow(current)) {
          dot(
            g.g,
            g.X(current),
            g.Y(model.f(current)),
            6, "sim-point-important"
          );
        }

        next.disabled = Boolean(stop);

        ui.say(
          "Itérés : " +
          values.map((v, i) =>
            "$x_{" + i + "}=" + precise(v) + "$"
          ).join(" ; ") +
          ".\n" +
          (stop ||
            "Le point grenat est le point courant. Clique sur Étape suivante pour tracer sa tangente.")
        );
      });
    },

    /* --------------------------------------------------------------
       6. INÉGALITÉ DE JENSEN
       -------------------------------------------------------------- */

    jensen(el) {
      const ui = panel(
        el, "Barycentre de quatre points d’une courbe convexe"
      );

      const models = {
        square: {
          f: x => x * x,
          y: [-0.5, 5.2]
        },

        exp: {
          f: x => Math.exp(x),
          y: [-0.5, 9.5]
        },

        abs: {
          f: x => Math.abs(x),
          y: [-0.3, 2.5]
        }
      };

      const type = formulas(ui.controls, "Fonction", [
        ["square", "$f(x)=x^2$"],
        ["exp", "$f(x)=\\mathrm e^x$"],
        ["abs", "$f(x)=|x|$"]
      ], ui.redraw);

      const xs = [];
      const ws = [];

      [-1.7, -0.5, 0.7, 1.6].forEach((v, i) => {
        xs.push(range(
          ui.controls, "$x_" + (i + 1) + "$",
          -2, 2, 0.01, v,
          t => num(t, 2), ui.redraw,
          "Abscisse du point " + (i + 1)
        ));

        ws.push(range(
          ui.controls, "Poids " + (i + 1),
          0, 100, 1, 25,
          t => num(t, 0), ui.redraw,
          "Poids brut du point " + (i + 1)
        ));
      });

      ui.controls.append(html(
        "p", "sim-note",
        "Chaque poids effectif est le poids réglé divisé par la somme des quatre poids."
      ));

      let g;

      draggable(ui, (key, u) => {
        xs[Number(key)].set(clamp(g.invX(u), -2, 2));
        ui.redraw();
      });

      ui.start(w => {
        const model = models[type.value];
        const f = model.f;

        g = graph(ui, w, -2.2, 2.2, ...model.y);

        const x = xs.map(a => a.value);
        const weight = ws.map(a => a.value);

        const points = x.map((a, i) => ({
          x: a,
          y: f(a),
          i
        }));

        // Ordre croissant des abscisses pour obtenir un polygone
        // non croisé, éventuellement dégénéré.
        const ordered = [...points].sort((a, b) => a.x - b.x);

        svgNode(g.g, "polygon", {
          points: ordered.map(p =>
            g.X(p.x) + "," + g.Y(p.y)
          ).join(" ")
        }, "sim-polygon");

        curve(g, f, "sim-curve");

        points.forEach(p => {
          dot(
            g.g, g.X(p.x), g.Y(p.y), 4.5,
            weight[p.i] === 0 ? "sim-open" : "sim-point"
          );
        });

        const total = sum(weight);

        const occupied = points.map(p => ({
          x: g.X(p.x) - 7,
          y: g.Y(p.y) - 7,
          w: 14,
          h: 14
        }));

        if (total === 0) {
          ui.say(
            "Les quatre poids sont nuls : on ne peut pas les normaliser. $G$, $M$ et leur écart ne sont pas définis."
          );
        } else {
          const active = x.filter((_, i) => weight[i] > 0);

          const identical = active.every(a => a === active[0]);

          // Cas d'égalité mathématiques, indépendamment
          // des petites erreurs d'arrondi du calcul flottant.
          const equal =
            identical ||
            (type.value === "abs" &&
              (active.every(a => a >= 0) ||
               active.every(a => a <= 0)));

          const gx = identical
            ? active[0]
            : sum(x.map((a, i) => Math.round(100 * a) * weight[i])) / (100 * total);

          const my = f(gx);

          const gy = equal
            ? my
            : sum(points.map(p => p.y * weight[p.i])) / total;

          const gap = Math.max(0, gy - my);

          segment(g, gx, my, gx, gy, "sim-important-line");

          // Si G = M, deux cercles concentriques permettent
          // de représenter les deux points au même endroit.
          dot(
            g.g, g.X(gx), g.Y(my),
            equal ? 8 : 5, "sim-open"
          );

          dot(
            g.g, g.X(gx), g.Y(gy),
            6, "sim-point-important"
          );

          for (const y of [my, gy]) {
            occupied.push({
              x: g.X(gx) - 8,
              y: g.Y(y) - 8,
              w: 16,
              h: 16
            });
          }

          if (equal) {
            annotate(
              ui, g, occupied, gx, my,
              "G = M", "sim-text-important"
            );
          } else {
            annotate(
              ui, g, occupied, gx, gy,
              "G", "sim-text-important"
            );

            annotate(ui, g, occupied, gx, my, "M");
          }

          ui.say(
            "Poids normalisés (arrondis) : " +
            weight.map(v => dol(pct(v / total))).join(" ; ") +
            ".\n$G$ a pour coordonnées $(" +
            precise(gx, 4) + "\\,;" + precise(gy) +
            ")$ et $M$ a pour coordonnées $(" +
            precise(gx, 4) + "\\,;" + precise(my) +
            ")$. L’écart $GM$ vaut " + dol(precise(gap)) + ". " +
            (equal
              ? "Les points $G$ et $M$ sont confondus."
              : "Le point $G$ est au-dessus de $M$.")
          );
        }

        points.forEach(p => {
          annotate(ui, g, occupied, p.x, p.y, "A_" + (p.i + 1));
        });

        points.forEach(p => {
          handle(ui, g, p.x, p.y, String(p.i));
        });
      });
    }
  };
})();

document.querySelectorAll('[data-simulation]').forEach(el => Simulations[el.dataset.simulation]?.(el));