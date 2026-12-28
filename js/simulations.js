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
  // « x = 1,5 » si la valeur affichée est exacte, sinon « x ≈ 1,33 ».
  const egal = (v, nom, digits = 2) => "$" + nom +
    (Math.abs(v * 10 ** digits - Math.round(v * 10 ** digits)) < 1e-9 ? "=" : "\\approx") +
    num(v, digits) + "$";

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

  // Nom d'un point, en italique comme dans une formule.
  const lettre = (p, x, y, t, c = "") => {
    const e = label(p, x, y, "", c + " sim-math sim-nom");
    e.innerHTML = Formules.svg(t);
  };

  // Structure commune : commandes, SVG, résultat textuel.
  function panel(el, title, height = H) {
    el.replaceChildren();

    const controls = html("div", "sim-controls");
    const frame = html("div", "sim-frame");

    const svg = svgNode(frame, "svg", {
      role: "img",
      "aria-label": title,
      width: "100%",
      height
    }, "sim-svg");

    if (height !== H) svg.style.height = height + "px";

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

      svg.setAttribute("viewBox", "0 0 " + w + " " + height);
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

    // Le nom et la valeur s'écrivent ensemble, « q = 1,9 » ou « Parties : 200 »,
    // pour qu'aucune valeur ne se lise avec le nom du réglage voisin.
    const nom = html("span");
    const seule = /^\$([^$]+)\$$/.exec(name);
    lab.append(nom, input);
    parent.append(lab);

    function sync() {
      const t = format(Number(input.value));
      Formules.ecrit(nom, seule
        ? "$" + seule[1] + "=" + t + "$"
        : name + "\u00a0: " + (/^[−\d]/.test(t) && !/[€°]/.test(t) ? "$" + t + "$" : t));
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
    const top = options.top ?? 16;
    const bottom = options.bottom ?? H - 38;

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

    const yt = options.yTicks || ticks(ymin, ymax, 6).map(y => [y, num(y, 4)]);

    for (const x of xt) {
      line(svg, X(x), top, X(x), bottom, "sim-grid");
      label(svg, X(x), bottom + 21, num(x, 4), "sim-tick");
    }

    for (const [y, t] of yt) {
      line(svg, left, Y(y), right, Y(y), "sim-grid");
      label(svg, left - 7, Y(y), "", "sim-tick", "end").innerHTML = t;
    }

    rect(svg, left, top, right - left, bottom - top, "sim-border");

    if (xmin <= 0 && xmax >= 0) {
      line(svg, X(0), top, X(0), bottom, "sim-axis");
    }

    if (ymin <= 0 && ymax >= 0) {
      line(svg, left, Y(0), right, Y(0), "sim-axis");
    }

    const defs = svgNode(svg, "defs");
    const clip = svgNode(defs, "clipPath", { id: ui.id + (options.clip || "") });

    rect(clip, left, top, right - left, bottom - top);

    const g = svgNode(svg, "g", {
      "clip-path": "url(#" + ui.id + (options.clip || "") + ")"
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
     LES SIMULATIONS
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
          sup + "."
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
              stop = "Trente étapes ont été effectuées. Recommencez pour choisir un autre départ.";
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
            "Le point grenat est le point courant. Cliquez sur Étape suivante pour tracer sa tangente.")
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
    },

    /* --------------------------------------------------------------
       7. SECOND DEGRÉ : L'ÉQUATION f(x) = k
       -------------------------------------------------------------- */

    parabole(el) {
      const ui = panel(el, "Parabole coupée par une droite horizontale");

      const reglage = (nom, min, max, v, titre) => range(
        ui.controls, nom, min, max, 0.1, v,
        t => num(t, 1), ui.redraw, titre
      );

      const a = reglage("$a$", -2, 2, 0.5, "Coefficient a");
      const b = reglage("$b$", -4, 4, -1, "Coefficient b");
      const c = reglage("$c$", -4, 4, -2, "Coefficient c");
      const k = reglage("$k$", -7, 7, 2, "Hauteur de la droite");

      let g;

      draggable(ui, (_, u, v) => {
        k.set(clamp(g.invY(v), -7, 7));
        ui.redraw();
      });

      ui.start(w => {
        // Calculs en dixièmes : le signe du discriminant est exact.
        const [A, B, C, K] = [a, b, c, k].map(r => Math.round(10 * r.value));
        const f = x => (A * x * x + B * x + C) / 10;

        g = graph(ui, w, -6, 6, -8, 8);
        curve(g, f, "sim-curve");
        segment(g, -6, K / 10, 6, K / 10, "sim-dashed");

        const occupied = [];

        const point = (x, y, cls) => {
          dot(g.g, g.X(x), g.Y(y), 6, cls);
          occupied.push({ x: g.X(x) - 8, y: g.Y(y) - 8, w: 16, h: 16 });
        };

        handle(ui, g, 5.6, K / 10, "k");
        dot(g.g, g.X(5.6), g.Y(K / 10), 5, "sim-open");
        annotate(ui, g, occupied, -5.4, K / 10, "y = k");

        if (A === 0) {
          ui.say(
            "Pour $a=0$, la fonction $f$ n’est plus du second degré : sa courbe est une droite."
          );
          return;
        }

        const xs = -B / (2 * A);
        const D = B * B - 4 * A * (C - K);

        point(xs, f(xs), "sim-point");
        annotate(ui, g, occupied, xs, f(xs), "S");

        const roots = D < 0 ? [] : D === 0 ? [xs]
          : [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)]
            .sort((x, y) => x - y);

        roots.forEach(x => {
          segment(g, x, K / 10, x, 0, "sim-important-line");
          point(x, K / 10, "sim-point-important");
        });

        ui.say(
          "Le discriminant de l’équation $f(x)-k=0$ est $\\Delta=b^2-4a(c-k)=" +
          num(D / 100, 2) + "$. " +
          (D < 0
            ? "L’équation $f(x)=k$ n’a pas de solution réelle."
            : D === 0
              ? "L’équation $f(x)=k$ a une seule solution, l’abscisse du sommet : " +
                egal(xs, "x") + "."
              : "L’équation $f(x)=k$ a deux solutions : " +
                egal(roots[0], "x_1") + " et " + egal(roots[1], "x_2") + ".") +
          "\nLe sommet $S$ a pour abscisse " + egal(xs, "-\\dfrac{b}{2a}") +
          " et pour ordonnée " + egal(f(xs), "f\\left(-\\dfrac{b}{2a}\\right)") + " : c’est le " +
          (A > 0 ? "minimum" : "maximum") + " de $f$."
        );
      });
    },

    /* --------------------------------------------------------------
       8. PRODUIT SCALAIRE ET PROJETÉ ORTHOGONAL
       -------------------------------------------------------------- */

    projection(el) {
      const ui = panel(el, "Deux vecteurs et projeté orthogonal");

      const ab = range(
        ui.controls, "$AB$", 1, 6, 0.1, 5,
        v => num(v, 1), ui.redraw, "Longueur AB"
      );
      const ac = range(
        ui.controls, "$AC$", 0.5, 5, 0.1, 4,
        v => num(v, 1), ui.redraw, "Longueur AC"
      );
      const an = range(
        ui.controls, "$\\widehat{BAC}$", 0, 180, 1, 50,
        v => num(v, 0) + "\u00a0°", ui.redraw, "Angle BAC en degrés"
      );

      let u0, X, Y;

      draggable(ui, (key, u, v) => {
        const x = (u - X(0)) / u0;
        const y = (Y(0) - v) / u0;

        if (key === "B") {
          ab.set(x);
        } else {
          ac.set(Math.hypot(x, y));
          an.set(y <= 0
            ? (x >= 0 ? 0 : 180)
            : Math.atan2(y, x) * 180 / Math.PI);
        }

        ui.redraw();
      });

      ui.start(w => {
        // Même unité sur les deux axes : l'angle est dessiné en vraie grandeur.
        u0 = Math.min((w - 50) / 11.4, 52);
        X = x => w / 2 + (x - 0.5) * u0;
        Y = y => 285 - y * u0;

        const svg = ui.svg;
        const L = ab.value;
        const M = ac.value;
        const t = an.value * Math.PI / 180;
        const cos = an.value === 90 ? 0 : Math.cos(t);
        const sin = an.value === 180 ? 0 : Math.sin(t);
        const [cx, cy, hx] = [M * cos, M * sin, M * cos];

        const fleche = (x, y, cls, tete) => {
          const n = Math.hypot(x, y);
          const [p, q] = [x / n, y / n];
          const s = 11 / u0;
          const [bx, by] = [x - s * p, y - s * q];

          line(svg, X(0), Y(0), X(bx), Y(by), cls);
          svgNode(svg, "polygon", {
            points: [[x, y], [bx - s * q / 2.4, by + s * p / 2.4],
              [bx + s * q / 2.4, by - s * p / 2.4]]
              .map(z => X(z[0]) + "," + Y(z[1])).join(" ")
          }, tete);
        };

        line(svg, 6, Y(0), w - 6, Y(0), "sim-axis");

        if (cy > 0.02) {
          line(svg, X(cx), Y(cy), X(hx), Y(0), "sim-dashed");

          const s = Math.min(9, cy * u0 / 2);
          const d = hx > 0 ? -s : s;

          svgNode(svg, "path", {
            d: "M" + (X(hx) + d) + "," + Y(0) + "v" + -s + "h" + -d
          }, "sim-step");
        }

        // Arc de l'angle
        if (an.value > 0) {
          const r = Math.min(26, 0.6 * M * u0);

          svgNode(svg, "path", {
            d: "M" + (X(0) + r) + "," + Y(0) + "A" + r + "," + r + " 0 0 0 " +
              (X(0) + r * cos) + "," + (Y(0) - r * sin)
          }, "sim-step");
        }

        fleche(L, 0, "sim-curve", "sim-bar");
        fleche(cx, cy, "sim-curve", "sim-bar");
        line(svg, X(0), Y(0) + 9, X(hx), Y(0) + 9, "sim-important-line");
        dot(svg, X(hx), Y(0), 5, "sim-point-important");

        const nom = (x, y, dx, dy, t2, cls = "sim-annotation") =>
          lettre(svg, X(x) + dx, Y(y) + dy, t2, cls);

        nom(0, 0, 0, 26, "A");
        nom(L, 0, 6, Math.abs(L - hx) * u0 < 18 ? -16 : 26, "B");
        nom(cx, cy, hx < 0 ? -12 : 12, -13, "C");
        nom(hx, 0, 0, Math.abs(hx) * u0 < 16 ? 42 : 26, "H", "sim-text-important");

        const p = { X, Y };

        handle(ui, p, L, 0, "B");
        handle(ui, p, cx, cy, "C");

        const ps = L * M * cos;
        const cosT = num(cos, 3);
        const s = Math.abs(cos - Math.round(cos * 1000) / 1000) < 1e-12 ? "=" : "\\approx";

        ui.say(
          "$\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=AB\\times AC\\times\\cos(\\widehat{BAC})$, soit $" +
          num(L, 1) + "\\times" + num(M, 1) + "\\times\\cos(" + num(an.value, 0) +
          "°)" + s + num(ps, 2) + "$.\n" +
          (cos === 0
            ? "Le point $H$ est confondu avec $A$ : les vecteurs sont orthogonaux et leur produit scalaire est nul."
            : "Le projeté orthogonal $H$ de $C$ sur la droite $(AB)$ vérifie $AH" + s +
              num(Math.abs(hx), 2) + "$. " +
              (cos > 0
                ? "Les vecteurs $\\overrightarrow{AB}$ et $\\overrightarrow{AH}$ ont le même sens, donc $\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=AB\\times AH$."
                : "Les vecteurs $\\overrightarrow{AB}$ et $\\overrightarrow{AH}$ sont de sens contraires, donc $\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=-AB\\times AH$."))
        );
      });
    },

    /* --------------------------------------------------------------
       9. DEUX JEUX DE MÊME ESPÉRANCE
       -------------------------------------------------------------- */

    jeux(el) {
      const ui = panel(el, "Gain moyen au fil des parties pour deux jeux de même espérance");
      const MAX = 500;

      const type = formulas(ui.controls, "Gain au jeu 2", [
        ["5", "$5$ €"], ["14", "$14$ €"], ["29", "$29$ €"]
      ], ui.redraw);

      const n = range(
        ui.controls, "Parties", 20, MAX, 10, 200,
        v => num(v, 0), ui.redraw, "Nombre de parties"
      );

      const buttons = html("div", "sim-buttons");
      ui.controls.append(buttons);

      let u1, u2;

      const tirage = () => {
        u1 = Array.from({ length: MAX }, Math.random);
        u2 = Array.from({ length: MAX }, Math.random);
      };

      button(buttons, "Nouveau tirage", () => { tirage(); ui.redraw(); });
      tirage();

      ui.start(w => {
        const N = n.value;
        const G = Number(type.value);

        // p(G+1) - 1 = 0,5 : l'espérance vaut 0,5 pour chaque choix.
        const p = 1.5 / (G + 1);

        const moyennes = (u, q, gain) => {
          let s = 0;
          return u.slice(0, N).map((v, i) => (s += v < q ? gain : -1) / (i + 1));
        };

        const m1 = moyennes(u1, 0.5, 2);
        const m2 = moyennes(u2, p, G);
        const g = graph(ui, w, 1, N, -1.2, 3.2);

        segment(g, 1, 0.5, N, 0.5, "sim-dashed");

        const trace = (m, cls) => svgNode(g.g, "path", {
          d: m.map((v, i) => (i ? "L" : "M") + g.X(i + 1) + "," + g.Y(v)).join("")
        }, cls);

        trace(m2, "sim-important-line");
        trace(m1, "sim-curve");

        const sigma = (G + 1) * Math.sqrt(p * (1 - p));

        ui.say(
          "Jeu 1 (en bleu) : on gagne $2$ € avec la probabilité $0,5$, sinon on perd $1$ €. L’espérance est $0,5$ € et l’écart type $1,5$ €.\n" +
          "Jeu 2 (en grenat) : on gagne $" + G + "$ € avec la probabilité $" + num(p, 2) +
          "$, sinon on perd $1$ €. L’espérance est aussi $0,5$ € et l’écart type vaut environ $" +
          num(sigma, 2) + "$ €.\n" +
          "Après $" + num(N, 0) + "$ parties, le gain moyen par partie est d’environ $" +
          num(m1[N - 1], 2) + "$ € au jeu 1 et $" + num(m2[N - 1], 2) + "$ € au jeu 2."
        );
      });
    },

    /* --------------------------------------------------------------
       10. LIRE LES VARIATIONS SUR LA COURBE DE LA DÉRIVÉE
       -------------------------------------------------------------- */

    derivee(el) {
      const ui = panel(el, "Courbe de la dérivée, puis courbe de la fonction", 540);

      const models = {
        cube: { d: x => x * x - 1, f: x => x ** 3 / 3 - x },
        aff: { d: x => 1 - x, f: x => x - x * x / 2 },
        carre: { d: x => (x - 1) ** 2, f: x => (x - 1) ** 3 / 3 }
      };

      const type = formulas(ui.controls, "Dérivée", [
        ["cube", "$f'(x)=x^2-1$"],
        ["aff", "$f'(x)=1-x$"],
        ["carre", "$f'(x)=(x-1)^2$"]
      ], ui.redraw);

      const x = range(
        ui.controls, "$x$", -3, 3, 0.05, -2,
        v => num(v, 2), ui.redraw, "Abscisse"
      );

      const c = range(
        ui.controls, "Décalage", -2, 2, 0.1, 0,
        v => num(v, 1), ui.redraw, "Décalage vertical de la courbe de f"
      );

      let g;

      draggable(ui, (_, u) => {
        x.set(clamp(g.invX(u), -3, 3));
        ui.redraw();
      });

      ui.start(w => {
        const m = models[type.value];
        const a = x.value;
        const d = Math.abs(m.d(a)) < 1e-9 ? 0 : m.d(a);
        const f = t => m.f(t) + c.value;

        const signe = (p, h) => {
          // Grenat où la dérivée est négative, bleu où elle est positive.
          curve(p, t => m.d(t) >= -1e-9 ? h(t) : NaN, "sim-curve");
          curve(p, t => m.d(t) <= 1e-9 ? h(t) : NaN, "sim-important-line");
        };

        g = graph(ui, w, -3.2, 3.2, -4, 6, { top: 30, bottom: 236, clip: "a" });
        const q = graph(ui, w, -3.2, 3.2, -6, 6, { top: 296, bottom: 502, clip: "b" });

        const titre = (y, t) => {
          const e = label(ui.svg, 60, y, "Courbe de ", "sim-annotation", "start");
          svgNode(e, "tspan", {}, "mi", t);
        };

        titre(14, "f\u2009′");
        titre(280, "f");

        signe(g, m.d);
        signe(q, f);

        line(ui.svg, g.X(a), g.top, g.X(a), g.bottom, "sim-dashed");
        line(ui.svg, q.X(a), q.top, q.X(a), q.bottom, "sim-dashed");

        const l = 0.9 / Math.sqrt(1 + d * d / 4);
        segment(q, a - l, f(a) - d * l, a + l, f(a) + d * l, "sim-tangente");

        dot(g.g, g.X(a), g.Y(m.d(a)), 6, "sim-point");
        dot(q.g, q.X(a), q.Y(f(a)), 6, "sim-point");
        handle(ui, g, a, clamp(m.d(a), -4, 6), "x");
        handle(ui, q, a, clamp(f(a), -6, 6), "x");

        ui.say(
          "Pour $x=" + num(a, 2) + "$, on lit $f'(x)" +
          (Math.abs(d * 100 - Math.round(d * 100)) < 1e-9 ? "=" : "\\approx") + num(d, 2) +
          "$ : c’est le coefficient directeur de la tangente à la courbe de $f$.\n" +
          (d > 0
            ? "La courbe de $f'$ est au-dessus de l’axe des abscisses : autour de ce réel, $f$ est strictement croissante."
            : d < 0
              ? "La courbe de $f'$ est en dessous de l’axe des abscisses : autour de ce réel, $f$ est strictement décroissante."
              : type.value === "carre"
                ? "La dérivée s’annule sans changer de signe : la tangente est horizontale, mais $f$ n’a pas d’extremum local."
                : "La dérivée s’annule en changeant de signe : $f$ admet un " +
                  (type.value === "cube" && a < 0 || type.value === "aff" ? "maximum" : "minimum") + " local.")
        );
      });
    },

    /* --------------------------------------------------------------
       11. VÉRIFIER N'EST PAS DÉMONTRER
       -------------------------------------------------------------- */

    recurrence(el) {
      const ui = panel(el, "Rangs vérifiés de 1 à 150");
      const MAX = 150;

      const premier = m => {
        if (m < 2) return false;
        for (let d = 2; d * d <= m; d++) if (m % d === 0) return false;
        return true;
      };

      const carre = m => Math.round(Math.sqrt(m)) ** 2 === m;

      // 7^n modulo 6, calculé de proche en proche.
      const div = n => {
        let r = 1;
        for (let i = 0; i < n; i++) r = r * 7 % 6;
        return r === 1;
      };

      const models = {
        euler: { p: n => premier(n * n + n + 41) },
        long: { p: n => premier(n * n - 79 * n + 1601) },
        pell: { p: n => !carre(991 * n * n + 1) },
        div: { p: div }
      };

      for (const m of Object.values(models)) {
        m.ok = Array.from({ length: MAX }, (_, i) => m.p(i + 1));
      }

      const type = formulas(ui.controls, "Propriété", [
        ["euler", "$n^2+n+41$ est un nombre premier"],
        ["long", "$n^2-79n+1601$ est un nombre premier"],
        ["pell", "$991n^2+1$ n’est pas un carré parfait"],
        ["div", "$7^n-1$ est divisible par $6$"]
      ], ui.redraw);

      const n = range(
        ui.controls, "Rangs vérifiés", 1, MAX, 1, 30,
        v => num(v, 0), ui.redraw, "Dernier rang vérifié"
      );

      ui.start(w => {
        const { ok } = models[type.value];
        const N = n.value;
        const col = 15;
        const s = Math.min(30, (w - 70) / col);
        const x0 = (w - s * col + 34) / 2;
        const y0 = (H - 10 * s) / 2;

        ok.forEach((v, i) => {
          const l = Math.floor(i / col);

          rect(
            ui.svg, x0 + (i % col) * s + 1, y0 + l * s + 1, s - 2, s - 2,
            i >= N ? "sim-track" : v ? "sim-bar" : "sim-bar-important"
          );

          if (i % col === 0) {
            label(ui.svg, x0 - 8, y0 + (l + 0.5) * s, num(i + 1, 0), "sim-tick", "end");
          }
        });

        const k = ok.indexOf(false);
        const faux = k >= 0 && k < N;

        ui.say(
          (faux
            ? "La propriété est vraie du rang $1$ au rang $" + k + "$, mais elle est fausse au rang $" + (k + 1) + "$ : " +
              (type.value === "euler"
                ? "$40^2+40+41=1\u202f681=41^2$."
                : "$80^2-79\\times80+1\u202f601=1\u202f681=41^2$.")
            : "La propriété est vraie pour tous les rangs vérifiés, de $1$ à $" + N + "$.") + "\n" +
          (faux
            ? "Un seul rang où elle est fausse suffit : la propriété n’est pas vraie pour tout $n\\geqslant1$."
            : type.value === "div"
              ? "Ici, une démonstration par récurrence est possible, car $7^{n+1}-1=7(7^n-1)+6$."
              : type.value === "pell"
                ? "Elle reste vraie bien plus loin que ce tableau, et pourtant elle n’est pas vraie pour tout $n\\geqslant1$."
                : "Ces vérifications ne permettent pas de conclure pour les rangs suivants.")
        );
      });
    },

    /* --------------------------------------------------------------
       12. LIMITE D'UNE SUITE ET BANDE
       -------------------------------------------------------------- */

    bande(el) {
      const ui = panel(el, "Termes d’une suite et bande autour d’un réel");
      const MAX = 70;

      const models = {
        inv: { u: n => 2 + 3 / (n + 1), l: 2, e: n => 3 / (n + 1) },
        alt: { u: n => 2 + 3 * (-0.8) ** n, l: 2, e: n => 3 * 0.8 ** n },
        osc: { u: n => 2 + (n % 2 ? -1 : 1), l: 3, e: n => n % 2 ? 2 : 0 }
      };

      const type = formulas(ui.controls, "Suite", [
        ["inv", "$u_n=2+\\dfrac{3}{n+1}$"],
        ["alt", "$u_n=2+3\\times(-0,8)^n$"],
        ["osc", "$u_n=2+(-1)^n$"]
      ], ui.redraw);

      const eps = range(
        ui.controls, "$\\varepsilon$", 0.05, 1.5, 0.01, 0.5,
        v => num(v, 2), ui.redraw, "Demi-largeur de la bande"
      );

      ui.start(w => {
        const m = models[type.value];
        const E = eps.value;
        const g = graph(ui, w, -1, MAX, -1.5, 5.5, { integerX: true });

        rect(
          g.g, g.X(-1), g.Y(m.l + E),
          g.X(MAX) - g.X(-1), g.Y(m.l - E) - g.Y(m.l + E), "sim-band"
        );
        segment(g, -1, m.l, MAX, m.l, "sim-dashed");

        // Premier rang à partir duquel l'écart, décroissant, est inférieur à ε.
        // La petite marge évite de compter un écart égal à ε, à l'arrondi près.
        let N = 0;
        if (type.value !== "osc") {
          while (m.e(N) >= E * (1 - 1e-12)) N++;
          segment(g, N, -1.5, N, 5.5, "sim-dashed");
        }

        for (let n = 0; n <= MAX; n++) {
          dot(
            g.g, g.X(n), g.Y(m.u(n)), w < 500 ? 2.6 : 3.6,
            m.e(n) < E * (1 - 1e-12) ? "sim-point" : "sim-point-important"
          );
        }

        ui.say(type.value === "osc"
          ? "Les termes de rang pair valent $3$ et sont dans la bande $]" + num(m.l - E, 2) + "\\,;" + num(m.l + E, 2) +
            "[$. Ceux de rang impair valent $1$ et restent en dehors, aussi loin que l’on aille : la suite ne tend pas vers $3$."
          : "Pour $\\varepsilon=" + num(E, 2) + "$, tous les termes sont dans l’intervalle $]" +
            num(m.l - E, 2) + "\\,;" + num(m.l + E, 2) + "[$ à partir du rang $" + N + "$" +
            (N ? ", et le terme de rang $" + (N - 1) + "$ n’y est pas." : ".")
        );
      });
    },

    /* --------------------------------------------------------------
       13. POSITIONS RELATIVES DE DEUX DROITES DE L'ESPACE
       -------------------------------------------------------------- */

    droites(el) {
      const ui = panel(el, "Cube et deux droites de l’espace", 400);

      const S = {
        A: [0, 0, 0], B: [1, 0, 0], C: [1, 1, 0], D: [0, 1, 0],
        E: [0, 0, 1], F: [1, 0, 1], G: [1, 1, 1], H: [0, 1, 1]
      };

      const FACES = [
        ["ABCD", [0, 0, -1]], ["EFGH", [0, 0, 1]], ["ABFE", [0, -1, 0]],
        ["DCGH", [0, 1, 0]], ["ADHE", [-1, 0, 0]], ["BCGF", [1, 0, 0]]
      ];

      const ARETES = ["AB", "BC", "CD", "DA", "EF", "FG", "GH", "HE", "AE", "BF", "CG", "DH"];

      const models = {
        AFBG: "non", ABCG: "non", AGBH: "sec", ABHG: "par"
      };

      const type = formulas(ui.controls, "Droites", Object.keys(models).map(k =>
        [k, "$(" + k.slice(0, 2) + ")$ et $(" + k.slice(2) + ")$"]
      ), ui.redraw);

      const az = range(
        ui.controls, "Tourner", 0, 360, 1, 325,
        v => num(v, 0) + "\u00a0°", ui.redraw, "Rotation autour de l’axe vertical"
      );
      const ele = range(
        ui.controls, "Incliner", -90, 90, 1, 20,
        v => num(v, 0) + "\u00a0°", ui.redraw, "Hauteur du regard"
      );

      // On tourne aussi en faisant glisser le dessin ; au doigt,
      // un geste vertical fait toujours défiler la page.
      const svg = ui.svg;
      let prise = null;

      svg.style.touchAction = "pan-y";
      svg.style.cursor = "grab";
      svg.addEventListener("pointerdown", e => {
        if (e.button) return;
        prise = [e.pointerId, e.clientX, e.clientY, az.value, ele.value];
        svg.setPointerCapture(e.pointerId);
      });
      svg.addEventListener("pointermove", e => {
        if (!prise || prise[0] !== e.pointerId) return;
        az.set((((prise[3] - (e.clientX - prise[1]) * 0.5) % 360) + 360) % 360);
        if (e.pointerType === "mouse") ele.set(prise[4] + (e.clientY - prise[2]) * 0.5);
        ui.redraw();
      });
      for (const t of ["pointerup", "pointercancel"]) {
        svg.addEventListener(t, () => { prise = null; });
      }

      ui.start(w => {
        const a = az.value * Math.PI / 180;
        const h = ele.value * Math.PI / 180;
        const u = Math.min(150, w * 0.42);

        // Projection orthogonale : droite et haut de l'écran, puis
        // direction de l'œil (la profondeur augmente vers l'observateur).
        const droite = [Math.cos(a), Math.sin(a), 0];
        const oeil = [Math.sin(a) * Math.cos(h), -Math.cos(a) * Math.cos(h), Math.sin(h)];
        const haut = [-Math.sin(a) * Math.sin(h), Math.cos(a) * Math.sin(h), Math.cos(h)];
        const sc = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];

        const proj = p => {
          const c = p.map(t => t - 0.5);
          return [w / 2 + u * sc(c, droite), 200 - u * sc(c, haut), sc(c, oeil)];
        };

        const trait = (p, q, c) => line(svg, p[0], p[1], q[0], q[1], c);
        const vue = Object.fromEntries(FACES.map(([f, n]) => [f, sc(n, oeil) > 1e-9]));

        for (const x of ARETES) {
          const visible = FACES.some(([f]) =>
            f.includes(x[0]) && f.includes(x[1]) && vue[f]);

          trait(proj(S[x[0]]), proj(S[x[1]]), visible ? "sim-arete" : "sim-arete-cachee");
        }

        const k = type.value;
        const genre = models[k];

        const D = [k.slice(0, 2), k.slice(2)].map((d, i) => {
          const [p, q] = [S[d[0]], S[d[1]]];
          const v = q.map((t, j) => t - p[j]);
          const e = 0.35 / Math.hypot(...v) ;
          const en = t => p.map((z, j) => z + t * v[j]);

          return {
            p: proj(en(-e)), q: proj(en(1 + e)),
            c: i ? "sim-important-line" : "sim-curve"
          };
        });

        // Point commun apparent des deux segments dessinés.
        const [d1, d2] = D;
        const v1 = [d1.q[0] - d1.p[0], d1.q[1] - d1.p[1]];
        const v2 = [d2.q[0] - d2.p[0], d2.q[1] - d2.p[1]];
        const det = v1[0] * v2[1] - v1[1] * v2[0];
        const r = [d2.p[0] - d1.p[0], d2.p[1] - d1.p[1]];
        const s = (r[0] * v2[1] - r[1] * v2[0]) / det;
        const t = (r[0] * v1[1] - r[1] * v1[0]) / det;
        const croise = Math.abs(det) > 1 && s >= 0 && s <= 1 && t >= 0 && t <= 1;

        if (croise && genre === "non") {
          const z1 = d1.p[2] + s * (d1.q[2] - d1.p[2]);
          const z2 = d2.p[2] + t * (d2.q[2] - d2.p[2]);

          // La droite de devant est dessinée en dernier, avec un liseré.
          if (z1 > z2) D.reverse();
        }

        D.forEach((d, i) => {
          if (i && croise && genre === "non") trait(d.p, d.q, "sim-lisere");
          trait(d.p, d.q, d.c);
        });

        if (genre === "sec") {
          const o = proj([0.5, 0.5, 0.5]);
          dot(svg, o[0], o[1], 5.5, "sim-point");
          lettre(svg, o[0] + 14, o[1] - 14, "I", "sim-annotation");
        }

        for (const [nom, p] of Object.entries(S)) {
          const [x, y] = proj(p);
          const n = Math.hypot(x - w / 2, y - 200) || 1;

          lettre(
            svg, x + 17 * (x - w / 2) / n + (n < 5 ? 12 : 0),
            y + 17 * (y - 200) / n, nom, "sim-annotation"
          );
        }

        const noms = "Les droites $(" + k.slice(0, 2) + ")$ (en bleu) et $(" + k.slice(2) + ")$ (en grenat) ";

        ui.say(noms + (
          genre === "non"
            ? "ne sont pas coplanaires : elles ne sont ni sécantes ni parallèles.\n" +
              (croise
                ? "Sur ce dessin, elles semblent se couper. L’une passe pourtant devant l’autre, et il suffit de tourner le cube pour les voir se séparer."
                : "Vues d’ici, les parties dessinées ne se croisent pas.")
            : genre === "sec"
              ? "sont sécantes en $I$, le centre du cube.\nElles se coupent en ce point quel que soit l’angle sous lequel on regarde le cube."
              : "sont parallèles, car $\\overrightarrow{AB}=\\overrightarrow{HG}$.\nQuand on tourne le cube, leurs dessins restent parallèles ou se superposent (si l’on regarde exactement dans leur direction, on ne voit plus que deux points)."
        ));
      });
    },

    /* --------------------------------------------------------------
       14. ÉVOLUTION LINÉAIRE, ÉVOLUTION EXPONENTIELLE
       -------------------------------------------------------------- */

    modeles(el) {
      const ui = panel(el, "Suite arithmétique et suite géométrique de même premier terme");

      const r = range(
        ui.controls, "$r$", 10, 200, 10, 100,
        v => num(v, 0), ui.redraw, "Raison de la suite arithmétique"
      );
      const t = range(
        ui.controls, "$t$", 1, 15, 0.5, 5,
        v => num(v, 1) + "\u00a0%", ui.redraw, "Taux d’évolution en pourcentage"
      );
      const m = range(
        ui.controls, "$n$ maximal", 5, 60, 1, 40,
        v => num(v, 0), ui.redraw, "Dernier rang affiché"
      );

      ui.start(w => {
        const M = m.value;
        const q = 1 + t.value / 100;
        const u = n => 1000 + r.value * n;
        const v = n => 1000 * q ** n;
        const top = 1.06 * Math.max(u(M), v(M));
        const g = graph(ui, w, 0, M, 0, top, { integerX: true });

        // Premier rang où v dépasse strictement u ; l'égalité ne peut
        // se produire qu'au rang 1, lorsque r = 10 t.
        let N = 1;
        while (v(N) <= u(N) + 1e-6) N++;

        if (N <= M) segment(g, N, 0, N, top, "sim-dashed");

        for (let n = 0; n <= M; n++) {
          const R = w < 500 ? 2.6 : 3.6;
          dot(g.g, g.X(n), g.Y(u(n)), R, "sim-point");
          dot(g.g, g.X(n), g.Y(v(n)), R, "sim-point-important");
        }

        ui.say(
          "En bleu : $u_{n+1}=u_n+" + num(r.value, 0) + "$, donc $u_n=1\u202f000+" + num(r.value, 0) + "n$.\n" +
          "En grenat : $v_{n+1}=" + num(q, 3) + "\\,v_n$, donc $v_n=1\u202f000\\times" + num(q, 3) + "^n$.\n" +
          (N === 1
            ? "On a $v_n>u_n$ dès le rang $1$."
            : "On a $v_n>u_n$ à partir du rang $" + num(N, 0) + "$" + (N > M ? ", en dehors du graphique." : "."))
        );
      });
    },

    /* --------------------------------------------------------------
       15. MÉTHODE DES RECTANGLES
       -------------------------------------------------------------- */

    rectangles(el) {
      const ui = panel(el, "Encadrement d’une intégrale par des rectangles");

      const models = {
        carre: { f: x => x * x, I: 1 / 3, t: "\\int_0^1x^2\\,\\mathrm dx=\\dfrac13" },
        exp: { f: x => Math.exp(-x), I: 1 - Math.exp(-1), t: "\\int_0^1\\mathrm e^{-x}\\,\\mathrm dx=1-\\mathrm e^{-1}" },
        ln: { f: x => 1 / (1 + x), I: Math.LN2, t: "\\int_0^1\\dfrac{1}{1+x}\\,\\mathrm dx=\\ln(2)" }
      };

      const type = formulas(ui.controls, "Fonction", [
        ["carre", "$f(x)=x^2$"],
        ["exp", "$f(x)=\\mathrm e^{-x}$"],
        ["ln", "$f(x)=\\dfrac{1}{1+x}$"]
      ], ui.redraw);

      const n = range(
        ui.controls, "Rectangles", 1, 100, 1, 4,
        v => num(v, 0), ui.redraw, "Nombre de rectangles"
      );

      ui.start(w => {
        const m = models[type.value];
        const N = n.value;
        const g = graph(ui, w, -0.1, 1.1, 0, 1.1);
        let s = 0;
        let S = 0;

        for (let k = 0; k < N; k++) {
          const [a, b] = [k / N, (k + 1) / N];
          const [bas, haut] = [m.f(a), m.f(b)].sort((x, y) => x - y);
          const larg = g.X(b) - g.X(a);

          s += bas / N;
          S += haut / N;
          rect(g.g, g.X(a), g.Y(haut), larg, g.Y(0) - g.Y(haut), "sim-rect-haut");
          rect(g.g, g.X(a), g.Y(bas), larg, g.Y(0) - g.Y(bas), "sim-rect-bas");
        }

        curve(g, x => x < 0 || x > 1 ? NaN : m.f(x), "sim-curve", 600);

        // Arrondis par défaut et par excès : l'encadrement affiché reste vrai.
        const bas4 = Math.floor(s * 1e4 + 1e-7) / 1e4;
        const haut4 = Math.ceil(S * 1e4 - 1e-7) / 1e4;

        ui.say(
          "La somme $s$ des aires des rectangles situés sous la courbe et la somme $S$ des aires des grands rectangles donnent l’encadrement\n" +
          "$" + num(bas4, 4) + "\\leqslant\\displaystyle\\int_0^1f(x)\\,\\mathrm dx\\leqslant" + num(haut4, 4) + "$.\n" +
          "L’écart entre les deux sommes est " + egal(S - s, "S-s", 4) + ".\n" +
          "Valeur exacte : $\\displaystyle" + m.t + "\\approx" + num(m.I, 4) + "$."
        );
      });
    },

    /* --------------------------------------------------------------
       16. ÉQUATION DIFFÉRENTIELLE y' = ay + b
       -------------------------------------------------------------- */

    equadiff(el) {
      const ui = panel(el, "Solution d’une équation différentielle et condition initiale");

      const reglage = (nom, min, max, v, titre) => range(
        ui.controls, nom, min, max, 0.1, v,
        x => num(x, 1), ui.redraw, titre
      );

      const a = reglage("$a$", -1.5, 1.5, -0.5, "Coefficient a");
      const b = reglage("$b$", -3, 3, 1, "Coefficient b");
      const y0 = reglage("$f(0)$", -5, 5, -3, "Condition initiale");

      let g;

      draggable(ui, (_, u, v) => {
        y0.set(clamp(g.invY(v), -5, 5));
        ui.redraw();
      });

      ui.start(w => {
        // Calculs en dixièmes : on sait exactement si la solution est constante.
        const [A, B, Y] = [a, b, y0].map(r => Math.round(10 * r.value));
        const al = A / 10;
        const be = B / 10;
        const c = -B / A;

        const sol = i => A === 0
          ? x => i + be * x
          : x => (i - c) * Math.exp(al * x) + c;

        g = graph(ui, w, 0, 8, -6, 6);

        for (let i = -12; i <= 12; i += 1.5) curve(g, sol(i), "sim-autre", 240);
        if (A !== 0) segment(g, 0, c, 8, c, "sim-dashed");

        curve(g, sol(Y / 10), "sim-curve");

        // Tangente au point d'abscisse 0 : son coefficient directeur est a f(0) + b.
        const d = (A * Y + 10 * B) / 100;
        const l = 1.2 / Math.sqrt(1 + d * d / 4);
        segment(g, 0, Y / 10, l, Y / 10 + d * l, "sim-tangente");

        dot(ui.svg, g.X(0), g.Y(Y / 10), 6, "sim-point-important");
        handle(ui, g, 0, Y / 10, "f");

        const terme = (k, lettre2) => k === 0 ? "" : (k < 0 ? "-" : "") +
          (Math.abs(k) === 10 ? "" : num(Math.abs(k) / 10, 1)) + lettre2;
        const cst = k => k === 0 ? "" : (k < 0 ? "-" : "+") + num(Math.abs(k) / 10, 1);
        const eq = A === 0 ? "y'=" + num(be, 1) : "y'=" + terme(A, "y") + cst(B);
        const debut = "Équation $" + eq + "$, avec $f(0)=" + num(Y / 10, 1) + "$.\n";

        if (A === 0) {
          ui.say(debut + "Pour $a=0$, la dérivée est constante : $f(x)=" +
            (B === 0 ? num(Y / 10, 1) : terme(B, "x") + cst(Y)) + "$.");
          return;
        }

        const C = Y / 10 - c;

        ui.say(
          debut + "La solution constante (en pointillés) est " + egal(c, "-\\dfrac ba") + ".\n" +
          (A * Y + 10 * B === 0
            ? "La condition initiale est égale à cette constante : la solution est la fonction constante elle-même."
            : "La solution est $f(x)=C\\mathrm e^{" + terme(A, "x") + "}-\\dfrac ba$, avec " +
              egal(C, "C=f(0)+\\dfrac ba") + ". " +
              (A < 0
                ? "Comme $a<0$, $f(x)$ tend vers $-\\dfrac ba$ lorsque $x$ tend vers $+\\infty$."
                : "Comme $a>0$ et $C" + (C > 0 ? ">" : "<") + "0$, $f(x)$ tend vers $" +
                  (C > 0 ? "+" : "-") + "\\infty$ lorsque $x$ tend vers $+\\infty$."))
        );
      });
    },

    /* --------------------------------------------------------------
       17. PROBABILITÉ ET AIRE SOUS UNE DENSITÉ
       -------------------------------------------------------------- */

    densite(el) {
      const ui = panel(el, "Densité et aire entre deux bornes");

      const models = {
        poly: { f: x => x < 0 || x > 4 ? NaN : 3 * x * (4 - x) / 32, F: x => (6 * x * x - x ** 3) / 32, h: 0.5,
          l: "$[0\\,;4]$" },
        unif: { f: x => x < 0 || x > 4 ? NaN : 0.25, F: x => x / 4, h: 0.5, l: "$[0\\,;4]$" },
        expo: { f: x => x < 0 ? NaN : Math.exp(-x), F: x => 1 - Math.exp(-x), h: 1.1, l: "$[0\\,;+\\infty[$" }
      };

      const type = formulas(ui.controls, "Densité", [
        ["poly", "$f(x)=\\dfrac{3}{32}x(4-x)$"],
        ["unif", "$f(x)=\\dfrac14$"],
        ["expo", "$f(x)=\\mathrm e^{-x}$"]
      ], ui.redraw);

      // Une borne déplacée au-delà de l'autre l'entraîne avec elle.
      const c = range(
        ui.controls, "$c$", 0, 4, 0.05, 1, v => num(v, 2),
        () => { if (c.value > d.value) d.set(c.value); ui.redraw(); }, "Borne inférieure"
      );
      const d = range(
        ui.controls, "$d$", 0, 4, 0.05, 2.5, v => num(v, 2),
        () => { if (d.value < c.value) c.set(d.value); ui.redraw(); }, "Borne supérieure"
      );

      let g;

      draggable(ui, (key, u) => {
        const x = clamp(g.invX(u), 0, 4);

        if (key === "c") {
          c.set(Math.min(x, d.value));
        } else {
          d.set(Math.max(x, c.value));
        }

        ui.redraw();
      });

      ui.start(w => {
        const m = models[type.value];
        const [p, q] = [c.value, d.value];

        g = graph(ui, w, -0.3, 5, 0, m.h);

        const pts = Array.from({ length: 121 }, (_, i) => {
          const x = p + (q - p) * i / 120;
          return g.X(x) + "," + g.Y(m.f(x));
        });

        svgNode(g.g, "path", {
          d: "M" + g.X(p) + "," + g.Y(0) + "L" + pts.join("L") + "L" + g.X(q) + "," + g.Y(0) + "Z"
        }, "sim-aire");

        curve(g, m.f, "sim-curve");

        for (const x of [p, q]) segment(g, x, 0, x, m.f(x), "sim-important-line");

        dot(ui.svg, g.X(p), g.Y(0), 6, "sim-point-important");
        dot(ui.svg, g.X(q), g.Y(0), 6, "sim-point-important");
        handle(ui, g, p, 0, "c");
        handle(ui, g, q, 0, "d");

        const P = m.F(q) - m.F(p);

        ui.say(
          "La variable aléatoire $X$ est à valeurs dans " + m.l + ".\n" +
          (p === q
            ? "$P(X=" + num(p, 2) + ")=0$ : pour $c=d$, l’aire est nulle."
            : egal(P, "P(" + num(p, 2) + "\\leqslant X\\leqslant " + num(q, 2) +
                ")$ $=\\displaystyle\\int_{" + num(p, 2) + "}^{" + num(q, 2) + "}f(x)\\,\\mathrm dx", 3) + ".")
        );
      });
    },

    /* --------------------------------------------------------------
       18. ÉCHELLE LOGARITHMIQUE
       -------------------------------------------------------------- */

    echelle(el) {
      const ui = panel(el, "Suite géométrique, échelle linéaire ou logarithmique");
      const MAX = 12;

      const type = formulas(ui.controls, "Échelle", [
        ["lin", "linéaire"], ["log", "logarithmique"]
      ], ui.redraw);

      const q = range(
        ui.controls, "$q$", 1.2, 2.1, 0.1, 2,
        v => num(v, 1), ui.redraw, "Raison de la suite"
      );
      const n = range(
        ui.controls, "$n$", 0, MAX, 1, 5,
        v => num(v, 0), ui.redraw, "Rang"
      );

      ui.start(w => {
        const log = type.value === "log";
        const u = k => 10 * q.value ** k;
        const h = k => log ? Math.log10(u(k)) : u(k);
        const N = n.value;

        const g = log
          ? graph(ui, w, -0.5, MAX + 0.5, 0, 5.2, {
            integerX: true,
            yTicks: [0, 1, 2, 3, 4, 5].map(k => [k, num(10 ** k, 0)])
          })
          : graph(ui, w, -0.5, MAX + 0.5, 0, 1.08 * u(MAX), { integerX: true });

        segment(g, N, 0, N, h(N), "sim-important-line");
        segment(g, -0.5, h(N), N, h(N), "sim-dashed");

        for (let k = 0; k <= MAX; k++) {
          dot(g.g, g.X(k), g.Y(h(k)), k === N ? 6 : 4.2, k === N ? "sim-point-important" : "sim-point");
        }

        ui.say(
          "$u_n=10\\times" + num(q.value, 1) + "^n$. Pour $n=" + N + "$ : " + egal(u(N), "u_{" + N + "}", 1) +
          " et " + egal(Math.log10(u(N)), "\\log(u_{" + N + "})", 2) + ".\n" +
          (log
            ? "La hauteur du point est proportionnelle à $\\log(u_n)$ : d’une graduation à la suivante, on multiplie par $10$."
            : "La hauteur du point est proportionnelle à $u_n$ : d’une graduation à la suivante, on ajoute toujours le même nombre.")
        );
      });
    },

    /* --------------------------------------------------------------
       19. COURBE DE LA FONCTION x ↦ k/x
       -------------------------------------------------------------- */

    hyperbole(el) {
      const ui = panel(el, "Courbe de la fonction qui à x associe k sur x");

      const k = range(
        ui.controls, "$k$", -6, 6, 0.5, 3,
        v => num(v, 1), ui.redraw, "Coefficient k"
      );

      let g;

      draggable(ui, (_, u, v) => {
        k.set(clamp(g.invY(v), -6, 6));
        ui.redraw();
      });

      ui.start(w => {
        const K = k.value;

        // En dehors du dessin, la courbe n'est pas tracée.
        const f = a => x => Math.abs(x) < 1e-9 || Math.abs(a / x) > 30 ? NaN : a / x;

        g = graph(ui, w, -8, 8, -7, 7);
        curve(g, f(1), "sim-autre", 1600);
        curve(g, f(K), "sim-curve", 1600);

        dot(ui.svg, g.X(1), g.Y(K), 6, "sim-point-important");
        handle(ui, g, 1, K, "k");

        const sur = "sur $\\left]-\\infty\\,;0\\right[$ et sur $\\left]0\\,;+\\infty\\right[$";

        ui.say(
          K === 0
            ? "Pour $k=0$, la fonction est nulle : sa courbe est l’axe des abscisses, privé de l’origine."
            : "$f(x)=\\dfrac{" + num(K, 1) + "}{x}$ et $f(1)=" + num(K, 1) + "$.\n" +
              "Comme $k" + (K > 0 ? ">" : "<") + "0$, $f$ est strictement " + (K > 0 ? "décroissante " : "croissante ") + sur + "."
        );
      });
    },

    /* --------------------------------------------------------------
       20. PIVOT DE GAUSS PAS À PAS
       -------------------------------------------------------------- */

    gauss(el) {
      // Une étape : [ligne modifiée, coefficient, ligne ajoutée, son coefficient],
      // ou "e" suivi de deux lignes pour un échange.
      const models = {
        une: {
          m: [[1, 2, -1, 2], [2, 3, 1, 11], [3, 8, -2, 13]],
          o: [[1, 1, 0, -2], [2, 1, 0, -3], [2, 1, 1, 2], [2, 1 / 7], [1, 1, 2, -3],
            [0, 1, 2, 1], [0, 1, 1, 2], [1, -1]],
          fin: "Le système a une unique solution : $(x\\,;y\\,;z)=(1\\,;2\\,;3)$."
        },
        inf: {
          m: [[0, 1, -1, 1], [1, 1, 1, 3], [2, 3, 1, 7]],
          o: [["e", 0, 1], [2, 1, 0, -2], [2, 1, 1, -1], [0, 1, 1, -1]],
          fin: "La dernière équation est toujours vérifiée. L’inconnue $z$ peut prendre n’importe quelle valeur : l’ensemble des solutions est $\\{(2-2z\\,;1+z\\,;z),\\ z\\in\\mathbb R\\}$."
        },
        vide: {
          m: [[1, 1, 1, 2], [1, 2, 3, 5], [2, 3, 4, 8]],
          o: [[1, 1, 0, -1], [2, 1, 0, -2], [2, 1, 1, -1]],
          fin: "La dernière équation, $0=1$, n’est jamais vérifiée : le système n’a pas de solution."
        }
      };

      el.replaceChildren();

      const controls = html("div", "sim-controls");
      const zone = html("div", "sim-systeme");
      const status = html("p", "dit");

      status.setAttribute("role", "status");
      el.append(controls, zone, status);

      let k = 0;

      const type = formulas(controls, "Système", [
        ["une", "$(S_1)$"], ["inf", "$(S_2)$"], ["vide", "$(S_3)$"]
      ], () => { k = 0; draw(); });

      const boutons = html("div", "sim-buttons");
      controls.append(boutons);

      const avant = button(boutons, "Étape précédente", () => { k--; draw(); });
      const apres = button(boutons, "Étape suivante", () => { k++; draw(); });

      const L = i => "L_" + (i + 1);

      const nom = ([i, a, j, c]) => {
        if (i === "e") return L(a) + "\\leftrightarrow " + L(j);

        const tete = L(i) + "\\leftarrow ";

        if (j === undefined) {
          return tete + (a === -1 ? "-" : "\\dfrac{1}{" + Math.round(1 / a) + "}") + L(i);
        }

        return tete + L(i) + (c < 0 ? "-" : "+") + (Math.abs(c) === 1 ? "" : Math.abs(c)) + L(j);
      };

      const applique = (m, [i, a, j, c]) => {
        const r = m.map(l => l.slice());

        if (i === "e") {
          [r[a], r[j]] = [r[j], r[a]];
        } else {
          // Tous les coefficients sont entiers : l'arrondi enlève l'erreur de 1/7.
          r[i] = m[i].map((v, t) => Math.round(a * v + (j === undefined ? 0 : c * m[j][t])));
        }

        return r;
      };

      // Chaque inconnue garde sa colonne ; les signes ont la leur.
      const ligne = l => {
        let vu = false;
        const t = ["x", "y", "z"].map((x, i) => {
          const v = l[i];
          if (v === 0) return i ? ["", ""] : [""];
          const signe = v < 0 ? "-" : vu ? "+" : "";
          const terme = (Math.abs(v) === 1 ? "" : Math.abs(v)) + x;
          vu = true;
          return i ? [signe, terme] : [signe + terme];
        }).flat();

        if (!vu) t[4] = "0";
        return [...t, "=", l[3]];
      };

      function draw() {
        const M = models[type.value];
        let m = M.m;

        for (let i = 0; i < k; i++) m = applique(m, M.o[i]);

        const op = k ? M.o[k - 1] : null;
        const change = !op ? [] : op[0] === "e" ? [op[1], op[2]] : [op[0]];

        zone.innerHTML = Formules.formule(
          "\\left\\{\\begin{array}{rcrcrcrl}" +
          m.map((l, i) => {
            const c = change.includes(i) ? "\\color{#8c1c2f}" : "";
            return [...ligne(l), "\\quad " + L(i)].map(t => c + t).join("&");
          }).join("\\\\[4pt]") +
          "\\end{array}\\right."
        );

        avant.disabled = k === 0;
        apres.disabled = k === M.o.length;

        Formules.ecrit(status,
          (op ? "Étape $" + k + "$ : $" + nom(op) + "$." : "Système de départ.") +
          (k === M.o.length ? "\n" + M.fin : "\nOpération suivante : $" + nom(M.o[k]) + "$.")
        );
      }

      draw();
    },

    /* --------------------------------------------------------------
       21. DÉTERMINANT ET AIRE
       -------------------------------------------------------------- */

    carre(el) {
      const ui = panel(el, "Image du carré unité par une matrice", 400);

      const reglage = (nom, v, titre) => range(
        ui.controls, nom, -2.5, 2.5, 0.1, v,
        x => num(x, 1), ui.redraw, titre
      );

      const a = reglage("$a$", 2, "Coefficient a");
      const b = reglage("$b$", 0.5, "Coefficient b");
      const c = reglage("$c$", 0.5, "Coefficient c");
      const d = reglage("$d$", 1.5, "Coefficient d");

      let u, X, Y;

      draggable(ui, (key, p, q) => {
        const x = (p - X(0)) / u;
        const y = (Y(0) - q) / u;

        if (key === "1") {
          a.set(x);
          c.set(y);
        } else {
          b.set(x);
          d.set(y);
        }

        ui.redraw();
      });

      ui.start(w => {
        // Même unité sur les deux axes : les aires sont respectées.
        u = Math.min((w - 30) / 6.4, 58);
        X = x => w / 2 + x * u;
        Y = y => 200 - y * u;

        const svg = ui.svg;
        const n = 3;

        for (let i = -n; i <= n; i++) {
          line(svg, X(i), Y(-n - 0.2), X(i), Y(n + 0.2), i ? "sim-grid" : "sim-axis");
          line(svg, X(-n - 0.2), Y(i), X(n + 0.2), Y(i), i ? "sim-grid" : "sim-axis");
        }

        // Déterminant en centièmes entiers : son signe est exact.
        const [A, B, C, D] = [a, b, c, d].map(r => Math.round(10 * r.value));
        const det = A * D - B * C;
        const [p, q] = [[A / 10, C / 10], [B / 10, D / 10]];
        const poly = (pts, cls) => svgNode(svg, "polygon", {
          points: pts.map(z => X(z[0]) + "," + Y(z[1])).join(" ")
        }, cls);

        poly([[0, 0], p, [p[0] + q[0], p[1] + q[1]], q], det < 0 ? "sim-aire" : "sim-aire-bleue");
        poly([[0, 0], [1, 0], [1, 1], [0, 1]], "sim-carre");

        const fleche = (z, cle) => {
          const l = Math.hypot(...z) * u;

          if (l > 1) {
            const [s, t] = [z[0] * u / l, -z[1] * u / l];
            const [x, y] = [X(z[0]), Y(z[1])];
            const k = Math.min(11, l);

            line(svg, X(0), Y(0), x - k * s, y - k * t, "sim-curve");
            svgNode(svg, "polygon", {
              points: [[x, y], [x - k * s - k * t / 2.4, y - k * t + k * s / 2.4],
                [x - k * s + k * t / 2.4, y - k * t - k * s / 2.4]].map(v => v.join(",")).join(" ")
            }, "sim-bar");
          }

          const f = l > 1 ? 18 / l : 0;

          lettre(
            svg, X(z[0]) + (l > 1 ? z[0] * u * f : cle === "1" ? 16 : -16),
            Y(z[1]) - (l > 1 ? z[1] * u * f : cle === "1" ? -14 : 14), "C_" + cle, "sim-annotation"
          );
        };

        fleche(p, "1");
        fleche(q, "2");
        handle(ui, { X, Y }, ...p, "1");
        handle(ui, { X, Y }, ...q, "2");

        const nul = [A, B, C, D].every(v => v === 0);

        ui.say(
          "$A=\\begin{pmatrix}" + num(A / 10, 1) + "&" + num(B / 10, 1) + "\\\\" + num(C / 10, 1) + "&" + num(D / 10, 1) +
          "\\end{pmatrix}$ et $\\det(A)=ad-bc=" + num(det / 100, 2) + "$.\n" +
          (det > 0
            ? "L’aire du parallélogramme est $" + num(det / 100, 2) + "$. Le déterminant est positif : l’orientation est conservée."
            : det < 0
              ? "L’aire du parallélogramme est $" + num(-det / 100, 2) + "$. Le déterminant est négatif : l’orientation est inversée."
              : nul
                ? "La matrice est nulle : tout le carré est envoyé sur l’origine."
                : "Les deux colonnes sont colinéaires : le parallélogramme est aplati sur une droite et $A$ n’est pas inversible.")
        );
      });
    },

    /* --------------------------------------------------------------
       22. INTÉGRALES DE RIEMANN
       -------------------------------------------------------------- */

    riemann(el) {
      const ui = panel(el, "Aire sous la courbe d’une fonction puissance");

      const type = formulas(ui.controls, "Intervalle", [
        ["inf", "$[1\\,;+\\infty[$"], ["zero", "$]0\\,;1]$"]
      ], () => { s.set(s.value); ui.redraw(); });

      const al = range(
        ui.controls, "$\\alpha$", 0.2, 3, 0.1, 2,
        v => num(v, 1), ui.redraw, "Exposant"
      );

      const borne = v => type.value === "inf" ? 1 + v / 5 : Math.max(0.01, (100 - v) / 100);

      const s = range(
        ui.controls, "Borne", 0, 100, 1, 45,
        v => num(borne(v), 2), ui.redraw, "Borne variable de l’intégrale"
      );

      // Intégrale entre 1 et x, dans l'ordre croissant des bornes.
      const I = (x, a) => a === 1 ? Math.abs(Math.log(x)) : Math.abs((x ** (1 - a) - 1) / (1 - a));

      ui.start(w => {
        const inf = type.value === "inf";
        const a = Math.round(10 * al.value) / 10;
        const x = borne(s.value);
        const f = t => t <= 0 ? NaN : t ** -a;
        const g = inf ? graph(ui, w, 0, 22, 0, 1.2) : graph(ui, w, 0, 1.2, 0, 12);
        const [p, q] = inf ? [1, x] : [x, 1];

        const pts = Array.from({ length: 241 }, (_, i) => {
          const t = p + (q - p) * i / 240;
          return g.X(t) + "," + g.Y(Math.min(f(t), 2 * g.ymax));
        });

        svgNode(g.g, "path", {
          d: "M" + g.X(p) + "," + g.Y(0) + "L" + pts.join("L") + "L" + g.X(q) + "," + g.Y(0) + "Z"
        }, "sim-aire");
        curve(g, t => { const y = f(t); return y > 3 * g.ymax ? NaN : y; }, "sim-curve", 1400);
        segment(g, x, 0, x, Math.min(f(x), 2 * g.ymax), "sim-important-line");

        const nom = inf ? "\\int_1^X" : "\\int_\\varepsilon^1";
        const e = num(a, 1);
        // Six décimales pour les petites valeurs, afin de distinguer 0,999999 de 1.
        const dec = v => v < 10 ? 6 : 2;
        const signe = v => Math.abs(v * 1e6 - Math.round(v * 1e6)) < 1e-6 && v < 1e6 &&
          Math.abs(v * 10 ** dec(v) - Math.round(v * 10 ** dec(v))) < 1e-6 ? "=" : "\\approx";
        const val = v => signe(v) + precise(v, dec(v));
        const conv = inf ? a > 1 : a < 1;

        ui.say(
          "Pour $" + (inf ? "X" : "\\varepsilon") + "=" + num(x, 2) + "$ : $\\displaystyle" + nom +
          "\\dfrac{\\mathrm dt}{" + (a === 1 ? "t" : "t^{" + e + "}") + "}" + val(I(x, a)) + "$.\n" +
          [2, 4, 6].map(k => {
            const t = 10 ** (inf ? k : -k);
            return "Pour $" + (inf ? "X" : "\\varepsilon") + "=10^{" + (inf ? k : -k) + "}$, elle vaut " +
              (signe(I(t, a)) === "=" ? "" : "environ ") + "$" + precise(I(t, a), dec(I(t, a))) + "$";
          }).join(" ; ").replace(/ ; Pour/g, " ; pour") + ".\n" +
          (conv
            ? "Ici, $\\alpha" + (inf ? ">" : "<") + "1$ : l’intégrale converge et vaut $\\dfrac{1}{" +
              (inf ? "\\alpha-1" : "1-\\alpha") + "}" + val(1 / Math.abs(1 - a)) + "$."
            : "Ici, $\\alpha" + (inf ? "\\leqslant" : "\\geqslant") + "1$ : l’intégrale diverge.")
        );
      });
    },

    /* --------------------------------------------------------------
       23. VITESSE DE CONVERGENCE DE DEUX SÉRIES
       -------------------------------------------------------------- */

    vitesse(el) {
      const ui = panel(el, "Restes de deux séries convergentes, en échelle logarithmique");
      const MAX = 20;

      // u : terme général pour n ≥ 1 ; r : valeur absolue du reste d'ordre N ;
      // s : premier rang où elle est inférieure à 10^-6.
      const partielle = (u, N) => {
        let t = 0;
        for (let n = N; n >= 1; n--) t += u(n);
        return t;
      };
      const fact = n => n < 2 ? 1 : n * fact(n - 1);

      const models = {
        carre: { u: n => 1 / (n * n), S: Math.PI ** 2 / 6, s: "1\u202f000\u202f000", t: "\\dfrac{1}{n^2}" },
        alt: { u: n => (n % 2 ? 1 : -1) / n, S: Math.LN2, s: "500\u202f000", t: "\\dfrac{(-1)^{n-1}}{n}" },
        geo: { u: n => 2 ** -n, S: 1, r: N => 2 ** -N, s: "20", t: "\\dfrac{1}{2^n}" },
        fact: { u: n => 1 / fact(n), S: Math.E - 1, s: "9", t: "\\dfrac{1}{n!}",
          r: N => { let t = 0; for (let n = N + 25; n > N; n--) t += 1 / fact(n); return t; } }
      };
      const reste = (m, N) => m.r ? m.r(N) : Math.abs(m.S - partielle(m.u, N));

      const items = Object.entries(models).map(([k, m]) => [k, "$" + m.t + "$"]);

      const un = formulas(ui.controls, "En bleu", items, ui.redraw);
      const deux = formulas(
        ui.controls, "En grenat", [items[2], items[0], items[1], items[3]], ui.redraw
      );

      const n = range(
        ui.controls, "$N$", 1, MAX, 1, 10,
        v => num(v, 0), ui.redraw, "Rang de la somme partielle"
      );

      ui.start(w => {
        const N = n.value;
        const g = graph(ui, w, 0, MAX + 0.5, -21, 1, {
          integerX: true,
          yTicks: [-20, -16, -12, -8, -4, 0].map(k => [
            k, k ? '10<tspan dy="-.5em" font-size=".75em">' + num(k, 0) + "</tspan>" : "1"
          ])
        });

        segment(g, N, -21, N, 1, "sim-dashed");

        const phrase = (choix, cls, couleur) => {
          const m = models[choix.value];

          for (let k = 1; k <= MAX; k++) {
            dot(g.g, g.X(k), g.Y(Math.log10(reste(m, k))), k === N ? 6 : 3.6, cls);
          }

          return couleur + ", $u_n=" + m.t + "$ : $S_{" + N + "}\\approx" + num(partielle(m.u, N), 6) +
            "$ et $|R_{" + N + "}|\\approx" + precise(reste(m, N), 6) + "$. On a $|R_N|<10^{-6}$ à partir de $N=" + m.s + "$.";
        };

        ui.say(
          phrase(un, "sim-point", "En bleu") + "\n" + phrase(deux, "sim-point-important", "En grenat")
        );
      });
    }
  };
})();

document.querySelectorAll('[data-simulation]').forEach(el => Simulations[el.dataset.simulation]?.(el));