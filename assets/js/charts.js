/* ==========================================================================
   LabPulse — tiny chart engine (SVG, zero dependencies)
   ========================================================================== */

(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    if (attrs) {
      for (const k in attrs) {
        if (attrs[k] != null) n.setAttribute(k, attrs[k]);
      }
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /* Catmull-Rom -> cubic bezier, gives a soft monitoring-style curve */
  function smoothPath(pts, tension) {
    if (!pts.length) return "";
    const t = tension == null ? 0.22 : tension;
    if (pts.length < 3) {
      return pts.map((p, i) => (i ? "L" : "M") + p[0] + " " + p[1]).join(" ");
    }
    let d = "M" + pts[0][0] + " " + pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) * t;
      const c1y = p1[1] + (p2[1] - p0[1]) * t;
      const c2x = p2[0] - (p3[0] - p1[0]) * t;
      const c2y = p2[1] - (p3[1] - p1[1]) * t;
      d += " C" + c1x + " " + c1y + " " + c2x + " " + c2y + " " + p2[0] + " " + p2[1];
    }
    return d;
  }

  function niceMax(v) {
    if (v <= 20) return 20;
    if (v <= 50) return 50;
    if (v <= 80) return 80;
    return 100;
  }

  function gradId() {
    return "g" + Math.random().toString(36).slice(2, 9);
  }

  /* map every rendered chart to its opts + observer for responsive redraw */
  const registry = new WeakMap();
  let ro = null;

  function register(node, opts, draw) {
    registry.set(node, { opts, draw });
    node.__draw = draw;
    if (!ro && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const rec = registry.get(entry.target);
          if (!rec) return;
          const w = entry.target.clientWidth;
          if (rec.lastW === w) return;
          rec.lastW = w;
          if (w > 0) rec.draw();
        });
      });
    }
    if (ro) {
      try {
        ro.observe(node);
      } catch (e) {}
    }
    draw();
  }

  /* ------------------------------------------------------------------- area */
  function area(node, opts) {
    const draw = () => {
      const w = node.clientWidth || 600;
      const h = opts.height || 240;
      const hasX = opts.xLabels !== false;
      const pad = {
        l: opts.padLeft != null ? opts.padLeft : 32,
        r: opts.padRight != null ? opts.padRight : 10,
        t: 12,
        b: hasX ? 24 : 8,
      };
      clear(node);
      const svg = el("svg", {
        width: w,
        height: h,
        viewBox: `0 0 ${w} ${h}`,
        role: "img",
      });
      node.appendChild(svg);

      const labels = opts.labels || [];
      const series = opts.series || [];
      const n = labels.length || (series[0] ? series[0].data.length : 0);
      if (!n) return;

      let dataMax = 0;
      series.forEach((s) => s.data.forEach((v) => (dataMax = Math.max(dataMax, v))));
      const yMax = opts.yMax || niceMax(dataMax);
      const iw = w - pad.l - pad.r;
      const ih = h - pad.t - pad.b;

      const x = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
      const y = (v) => pad.t + ih - (v / yMax) * ih;

      const defs = el("defs", null, svg);

      // horizontal grid + y labels
      const ticks = opts.yTicks || 4;
      for (let i = 0; i <= ticks; i++) {
        const val = (yMax / ticks) * i;
        const yy = y(val);
        el(
          "line",
          {
            x1: pad.l,
            x2: w - pad.r,
            y1: yy,
            y2: yy,
            stroke: i === 0 ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.055)",
            "stroke-width": 1,
            "stroke-dasharray": i === 0 ? "0" : "3 5",
          },
          svg
        );
        if (opts.yLabels !== false) {
          const t = el(
            "text",
            {
              x: pad.l - 8,
              y: yy + 3.5,
              "text-anchor": "end",
              "font-size": "10",
              fill: "#5C6472",
              "font-family": "var(--mono)",
              "letter-spacing": "-0.02em",
            },
            svg
          );
          t.textContent = Math.round(val) + "";
        }
      }

      // x labels
      if (hasX && labels.length) {
        const step = opts.xStep || Math.max(1, Math.ceil(n / (w < 520 ? 4 : 7)));
        labels.forEach((lb, i) => {
          if (i % step !== 0 && i !== n - 1) return;
          if (i === n - 1 && n % step !== 1 && n > 0 && n - 1 - Math.floor((n - 1) / step) * step < step * 0.5) {
            // avoid overlapping last label
          }
          const t = el(
            "text",
            {
              x: x(i),
              y: h - 6,
              "text-anchor": i === 0 ? "start" : i === n - 1 ? "end" : "middle",
              "font-size": "10",
              fill: "#5C6472",
              "font-family": "var(--mono)",
            },
            svg
          );
          t.textContent = lb;
        });
      }

      // series
      series.forEach((s, si) => {
        const pts = s.data.map((v, i) => [x(i), y(v)]);
        const line = smoothPath(pts, s.tension);
        const gid = gradId();

        if (s.fill !== false) {
          const g = el(
            "linearGradient",
            { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 },
            defs
          );
          el(
            "stop",
            { offset: "0%", "stop-color": s.color, "stop-opacity": s.areaOpacity || 0.26 },
            g
          );
          el(
            "stop",
            { offset: "62%", "stop-color": s.color, "stop-opacity": 0.06 },
            g
          );
          el(
            "stop",
            { offset: "100%", "stop-color": s.color, "stop-opacity": 0 },
            g
          );
          const ap = line + ` L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z`;
          el(
            "path",
            {
              d: ap,
              fill: `url(#${gid})`,
              class: "area-fill",
            },
            svg
          );
        }

        el(
          "path",
          {
            d: line,
            fill: "none",
            stroke: s.color,
            "stroke-width": s.width || 2,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            class: "area-line",
          },
          svg
        );

        // last point marker
        const last = pts[pts.length - 1];
        el(
          "circle",
          {
            cx: last[0],
            cy: last[1],
            r: 3.4,
            fill: s.color,
            stroke: "#0B0E12",
            "stroke-width": 2,
          },
          svg
        );
      });

      /* hover layer */
      const tip = document.createElement("div");
      tip.className = "chart-tip";
      node.appendChild(tip);

      const cross = el(
        "line",
        {
          y1: pad.t,
          y2: pad.t + ih,
          stroke: "rgba(255,255,255,.22)",
          "stroke-width": 1,
          "stroke-dasharray": "3 4",
          opacity: 0,
        },
        svg
      );
      const hoverDots = series.map((s) =>
        el("circle", {
          r: 4,
          fill: s.color,
          stroke: "#0B0E12",
          "stroke-width": 2,
          opacity: 0,
        }, svg)
      );

      const hit = el(
        "rect",
        {
          x: pad.l,
          y: pad.t,
          width: iw,
          height: ih,
          fill: "transparent",
          style: "cursor:crosshair",
        },
        svg
      );

      const onMove = (ev) => {
        const rect = svg.getBoundingClientRect();
        const px = ev.clientX - rect.left;
        let idx = Math.round(((px - pad.l) / iw) * (n - 1));
        idx = Math.max(0, Math.min(n - 1, idx));
        const cx = x(idx);
        cross.setAttribute("x1", cx);
        cross.setAttribute("x2", cx);
        cross.setAttribute("opacity", 1);
        hoverDots.forEach((dot, si) => {
          dot.setAttribute("cx", cx);
          dot.setAttribute("cy", y(series[si].data[idx]));
          dot.setAttribute("opacity", 1);
        });

        const rows = series
          .map(
            (s) =>
              `<div class="tl"><i style="background:${s.color}"></i>${s.name}<b>${
                (opts.tipFmt ? opts.tipFmt(s.data[idx]) : s.data[idx] + "%")
              }</b></div>`
          )
          .join("");
        tip.innerHTML = `<div class="ttl">${labels[idx] || ""}</div>${rows}`;
        tip.classList.add("on");
        const tw = tip.offsetWidth || 130;
        let left = cx;
        left = Math.max(tw / 2 + 2, Math.min(w - tw / 2 - 2, left));
        tip.style.left = left + "px";
        tip.style.top = y(Math.max.apply(null, series.map((s) => s.data[idx]))) + 2 + "px";
      };

      hit.addEventListener("mousemove", onMove);
      hit.addEventListener("mouseleave", () => {
        cross.setAttribute("opacity", 0);
        hoverDots.forEach((d) => d.setAttribute("opacity", 0));
        tip.classList.remove("on");
      });
    };

    register(node, opts, draw);
  }

  /* --------------------------------------------------------------- sparkline */
  function sparkline(node, opts) {
    const draw = () => {
      const w = node.clientWidth || 200;
      const h = opts.height || 46;
      clear(node);
      const svg = el("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}` });
      node.appendChild(svg);
      const data = opts.data || [];
      if (data.length < 2) return;
      const min = Math.min.apply(null, data);
      const max = Math.max.apply(null, data);
      const span = max - min || 1;
      const pad = 3;
      const pts = data.map((v, i) => [
        (i / (data.length - 1)) * w,
        h - pad - ((v - min) / span) * (h - pad * 2),
      ]);
      const line = smoothPath(pts, 0.2);
      const gid = gradId();
      const defs = el("defs", null, svg);
      const g = el("linearGradient", { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el("stop", { offset: "0%", "stop-color": opts.color, "stop-opacity": 0.42 }, g);
      el("stop", { offset: "100%", "stop-color": opts.color, "stop-opacity": 0 }, g);
      el(
        "path",
        { d: line + ` L${w} ${h} L0 ${h} Z`, fill: `url(#${gid})` },
        svg
      );
      el(
        "path",
        {
          d: line,
          fill: "none",
          stroke: opts.color,
          "stroke-width": 1.6,
          "stroke-linecap": "round",
        },
        svg
      );
      const last = pts[pts.length - 1];
      el("circle", { cx: last[0] - 1.5, cy: last[1], r: 2, fill: opts.color }, svg);
    };
    register(node, opts, draw);
  }

  /* ------------------------------------------------------------------- donut */
  function donut(node, opts) {
    const draw = () => {
      const size = opts.size || 168;
      const sw = opts.stroke || 13;
      clear(node);
      const svg = el("svg", {
        width: size,
        height: size,
        viewBox: `0 0 ${size} ${size}`,
      });
      node.appendChild(svg);
      const c = size / 2;
      const r = c - sw / 2 - 1;
      const circ = 2 * Math.PI * r;
      const data = opts.data || [];
      const total = data.reduce((a, d) => a + d.value, 0) || 1;
      const gap = opts.gap == null ? 2.5 : opts.gap;

      el(
        "circle",
        {
          cx: c,
          cy: c,
          r: r,
          fill: "none",
          stroke: "rgba(255,255,255,.055)",
          "stroke-width": sw,
        },
        svg
      );

      let acc = 0;
      data.forEach((d, i) => {
        const frac = d.value / total;
        const len = Math.max(0, frac * circ - gap);
        const c1 = el(
          "circle",
          {
            cx: c,
            cy: c,
            r: r,
            fill: "none",
            stroke: d.color,
            "stroke-width": sw,
            "stroke-linecap": "round",
            "stroke-dasharray": `${len} ${circ - len}`,
            "stroke-dashoffset": -acc * circ,
            transform: `rotate(-90 ${c} ${c})`,
            style:
              "transition: stroke-dasharray .9s cubic-bezier(.22,.61,.36,1); animation: donutIn .9s cubic-bezier(.22,.61,.36,1) both",
          },
          svg
        );
        c1.style.opacity = 1;
        acc += frac;
      });
    };
    register(node, opts, draw);
  }

  /* ------------------------------------------------------------------- gauge */
  function gauge(node, opts) {
    const draw = () => {
      const size = opts.size || 132;
      const sw = opts.stroke || 9;
      clear(node);
      const svg = el("svg", { width: size, height: size, viewBox: `0 0 ${size} ${size}` });
      node.appendChild(svg);
      const c = size / 2;
      const r = c - sw / 2 - 3;
      const circ = 2 * Math.PI * r;
      const sweep = 0.75; // 270°
      const trackLen = circ * sweep;
      const val = Math.max(0, Math.min(100, opts.value || 0));
      const valLen = trackLen * (val / 100);

      const gid = gradId();
      const defs = el("defs", null, svg);
      const g = el("linearGradient", { id: gid, x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
      const col = opts.color || "#5B8CFF";
      el("stop", { offset: "0%", "stop-color": opts.colorFrom || col, "stop-opacity": 0.95 }, g);
      el("stop", { offset: "100%", "stop-color": col }, g);

      const bg = el("circle", {
        cx: c,
        cy: c,
        r: r,
        fill: "none",
        stroke: "rgba(255,255,255,.07)",
        "stroke-width": sw,
        "stroke-linecap": "round",
        "stroke-dasharray": `${trackLen} ${circ}`,
        transform: `rotate(135 ${c} ${c})`,
      }, svg);
      bg.setAttribute("stroke-dashoffset", 0);

      const arc = el("circle", {
        cx: c,
        cy: c,
        r: r,
        fill: "none",
        stroke: `url(#${gid})`,
        "stroke-width": sw,
        "stroke-linecap": "round",
        "stroke-dasharray": `${valLen} ${circ}`,
        transform: `rotate(135 ${c} ${c})`,
        style: "transition: stroke-dasharray .8s cubic-bezier(.22,.61,.36,1)",
      }, svg);
      arc.setAttribute("filter", "none");

      // tidy tick at the end of the arc
      const a = (135 + 270 * (val / 100)) * (Math.PI / 180);
      if (val > 2) {
        el("circle", {
          cx: c + Math.cos(a) * r,
          cy: c + Math.sin(a) * r,
          r: sw / 2 + 2.5,
          fill: col,
          opacity: 0.16,
        }, svg);
      }
    };
    register(node, opts, draw);
  }

  /* -------------------------------------------------------------- horizontal bars */
  function hbars(node, opts) {
    const items = opts.items || [];
    const max = opts.max || Math.max.apply(null, items.map((i) => i.value)) || 1;
    node.innerHTML = items
      .map((it) => {
        const pct = Math.round((it.value / max) * 100);
        return `<div class="hb-row" data-id="${it.id || ""}" style="cursor:${
          it.id ? "pointer" : "default"
        }">
          <span class="hb-name" title="${it.label}">${it.label}</span>
          <span class="hb-track"><span class="hb-fill" style="width:${pct}%;background:${
          it.color || "linear-gradient(90deg,#3F6FE8,#7BA4FF)"
        }"></span></span>
          <span class="hb-val">${it.display != null ? it.display : it.value + "%"}</span>
        </div>`;
      })
      .join("");
  }

  /* ------------------------------------------------------------- column bars */
  function columns(node, opts) {
    const draw = () => {
      const w = node.clientWidth || 400;
      const h = opts.height || 120;
      clear(node);
      const svg = el("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}` });
      node.appendChild(svg);
      const data = opts.data || [];
      const labels = opts.labels || [];
      if (!data.length) return;
      const max = opts.max || Math.max.apply(null, data) || 1;
      const gap = 3;
      const bw = (w - gap * (data.length - 1)) / data.length;
      const base = h - (opts.labelAxis ? 16 : 0);
      data.forEach((v, i) => {
        const bh = Math.max(2, (v / max) * (base - 4));
        const xx = i * (bw + gap);
        el("rect", {
          x: xx,
          y: base - bh,
          width: bw,
          height: bh,
          rx: Math.min(2.5, bw / 2),
          fill: v === 0 ? "rgba(255,255,255,.07)" : opts.color || "#4C7DF0",
          opacity: 0.35 + 0.65 * (v / max),
        }, svg);
      });
      if (labels.length) {
        const step = Math.ceil(labels.length / 6);
        labels.forEach((lb, i) => {
          if (i % step !== 0) return;
          const t = el("text", {
            x: i * (bw + gap) + bw / 2,
            y: h - 3,
            "text-anchor": "middle",
            "font-size": "9.5",
            fill: "#5C6472",
            "font-family": "var(--mono)",
          }, svg);
          t.textContent = lb;
        });
      }
    };
    register(node, opts, draw);
  }

  window.LP = window.LP || {};
  window.LP.Charts = { area, sparkline, donut, gauge, hbars, columns };
})();
