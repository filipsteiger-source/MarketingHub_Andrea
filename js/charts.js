// =====================================================================
//  Grafy pro přehled – čisté SVG/HTML bez knihoven
//  Barvy řad patří entitě (stav, síť, klient), texty mají barvy textu.
//  Každá značka má data-tip: tooltip při najetí myší i po klepnutí prstem.
// =====================================================================

const escT = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Prstenec / koláč: segments = [{ label, value, color, tip }]
export function donut(segments, { center = "", sub = "", size = 132, stroke = 13 } = {}) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const r = 50 - stroke / 2 - 1, C = 2 * Math.PI * r;
  const gap = segments.filter((s) => s.value).length > 1 ? 1.6 : 0; // mezera v barvě podkladu mezi výsečemi
  let off = 0;
  const arcs = total ? segments.filter((s) => s.value).map((s) => {
    const len = (s.value / total) * C;
    const dash = Math.max(len - gap, 0.6);
    const el = `<circle class="seg" cx="50" cy="50" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${C - dash}" stroke-dashoffset="${-off}" data-tip="${escT(s.tip || `${s.label}\n${s.value}`)}"/>`;
    off += len;
    return el;
  }).join("") : "";
  return `<div class="viz-donut" style="--sz:${size}px"><svg viewBox="0 0 100 100" role="img" aria-label="${escT(segments.map((s) => `${s.label}: ${s.value}`).join(", "))}">
    <circle cx="50" cy="50" r="${r}" fill="none" class="track" stroke-width="${stroke}"/>
    <g transform="rotate(-90 50 50)">${arcs}</g></svg>
    <div class="viz-center"><b>${escT(center)}</b>${sub ? `<span>${escT(sub)}</span>` : ""}</div></div>`;
}

// Kroužek plnění 0–1
export function ring(pct, { label = "", sub = "", size = 64, stroke = 9, color = "var(--primary)", tip = "" } = {}) {
  const p = Math.max(0, Math.min(1, pct || 0));
  const r = 50 - stroke / 2 - 1, C = 2 * Math.PI * r;
  return `<div class="viz-ring" style="--sz:${size}px" ${tip ? `data-tip="${escT(tip)}"` : ""}><svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="${r}" fill="none" class="track" stroke-width="${stroke}"/>
    ${p ? `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${Math.max(p * C, 0.1)} ${C}" transform="rotate(-90 50 50)"/>` : ""}</svg>
    <div class="viz-center"><b>${escT(label)}</b>${sub ? `<span>${escT(sub)}</span>` : ""}</div></div>`;
}

// Sloupcový graf (případně skládaný): cols = [{ label, parts: [{ value, color, label }], tip, current, href, attrs }]
export function columns(cols, { fmt = (v) => String(v), height = 150, empty = "" } = {}) {
  const totals = cols.map((c) => c.parts.reduce((a, p) => a + p.value, 0));
  const max = Math.max(...totals, 0);
  if (!max && empty) return `<div class="empty small">${escT(empty)}</div>`;
  const top = niceMax(max || 1);
  return `<div class="viz-cols" style="--h:${height}px">
    <div class="viz-grid"><span data-v="${escT(fmt(top))}"></span><span data-v="${escT(fmt(top / 2))}"></span><span data-v="0"></span></div>
    <div class="viz-cols-in">${cols.map((c, i) => {
      const tag = c.href ? "a" : "div";
      return `<${tag} class="viz-col ${c.current ? "cur" : ""}" ${c.href ? `href="${c.href}"` : ""} ${c.attrs || ""} data-tip="${escT(c.tip || `${c.label}\n${fmt(totals[i])}`)}">
        <div class="viz-stack">${totals[i] && c.current ? `<span class="viz-val" style="bottom:calc(${(totals[i] / top) * 100}% + 4px)">${escT(fmt(totals[i]))}</span>` : ""}${c.parts.filter((p) => p.value).map((p) => `<i style="height:${(p.value / top) * 100}%;background:${p.color}"></i>`).join("")}</div>
        <span class="viz-lbl">${escT(c.label)}</span></${tag}>`;
    }).join("")}</div></div>`;
}

// Vodorovné pruhy: rows = [{ label, value, color, valueText, tip, html }]
export function hbars(rows, { fmt = (v) => String(v) } = {}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return `<div class="viz-hbars">${rows.map((r) => `<div class="viz-hbar" data-tip="${escT(r.tip || `${r.label}\n${fmt(r.value)}`)}">
    <span class="lbl">${r.html || escT(r.label)}</span>
    <div class="track"><i style="width:${Math.max((r.value / max) * 100, r.value ? 2 : 0)}%;background:${r.color}"></i></div>
    <b>${escT(r.valueText ?? fmt(r.value))}</b></div>`).join("")}</div>`;
}

// Skládaný pruh (složení celku) – parts = [{ label, value, color }]
export function stackBar(parts) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (!total) return `<div class="viz-stackbar empty-bar"></div>`;
  return `<div class="viz-stackbar">${parts.filter((p) => p.value).map((p) => `<i style="flex:${p.value};background:${p.color}" data-tip="${escT(`${p.label}\n${p.value}`)}"></i>`).join("")}</div>`;
}

// Malá křivka trendu
export function sparkline(values, { w = 96, h = 30, color = "var(--primary)" } = {}) {
  if (!values.length) return "";
  const max = Math.max(1, ...values), step = w / Math.max(values.length - 1, 1);
  const pts = values.map((v, i) => [i * step, h - 3 - (v / max) * (h - 6)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return `<svg class="viz-spark" viewBox="-3 0 ${w + 6} ${h}" width="${w}" height="${h}" aria-hidden="true">
    <path d="${d} L${w} ${h} L0 ${h} Z" fill="${color}" opacity=".08"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${lx}" cy="${ly}" r="3" fill="${color}" stroke="var(--panel)" stroke-width="1.5"/></svg>`;
}

// Legenda s hodnotami (identita nikdy jen barvou)
export function legend(items) {
  return `<div class="viz-legend">${items.map((it) => `<span class="it" ${it.attrs || ""}><i style="background:${it.color}"></i>${it.html || escT(it.label)}${it.value !== undefined ? `<b>${escT(it.value)}</b>` : ""}</span>`).join("")}</div>`;
}

function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

// ---------- Tooltip (myš i dotyk) ----------
let tipEl;
function showTip(target) {
  const txt = target.dataset.tip;
  if (!txt) return;
  tipEl ||= Object.assign(document.createElement("div"), { className: "viz-tip", role: "tooltip" });
  if (!tipEl.isConnected) document.body.append(tipEl);
  const [first, ...rest] = txt.split("\n");
  tipEl.innerHTML = `<b>${escT(first)}</b>${rest.map((l) => `<div>${escT(l)}</div>`).join("")}`;
  tipEl.classList.add("on");
  const r = target.getBoundingClientRect(), tr = tipEl.getBoundingClientRect();
  let x = r.left + r.width / 2 - tr.width / 2, y = r.top - tr.height - 8;
  if (y < 8) y = r.bottom + 8;
  x = Math.max(8, Math.min(x, innerWidth - tr.width - 8));
  tipEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}
const hideTip = () => tipEl?.classList.remove("on");
export function initTooltips() {
  document.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const t = e.target.closest?.("[data-tip]"); t ? showTip(t) : hideTip(); });
  document.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; const t = e.target.closest?.("[data-tip]"); t ? showTip(t) : hideTip(); }, { passive: true });
  addEventListener("scroll", hideTip, { passive: true });
  addEventListener("hashchange", hideTip);
}
