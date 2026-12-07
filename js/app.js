// =====================================================================
//  Marketingový portál – aplikace
// =====================================================================
import { api, isDemo } from "./api.js";
import { MAX_UPLOAD_MB } from "./config.js";

// ---------------------------------------------------------------------
//  Konstanty
// ---------------------------------------------------------------------
const NETWORKS = {
  instagram: { label: "Instagram", color: "#e1306c", limit: 2200 },
  facebook: { label: "Facebook", color: "#1877f2", limit: 63206 },
  tiktok: { label: "TikTok", color: "#111111", limit: 2200 },
  linkedin: { label: "LinkedIn", color: "#0a66c2", limit: 3000 },
  youtube: { label: "YouTube", color: "#ff0000", limit: 5000 },
  x: { label: "X (Twitter)", color: "#555555", limit: 280 },
  pinterest: { label: "Pinterest", color: "#bd081c", limit: 500 },
  other: { label: "Jiná", color: "#8b8fa8", limit: 10000 },
};
const FORMATS = { post: "Příspěvek", carousel: "Karusel", story: "Story", reel: "Reel", video: "Video", event: "Událost", ad: "Reklama", other: "Jiné" };
const STATUSES = { idea: "Nápad", draft: "Rozpracováno", review: "Ke schválení", approved: "Schváleno", scheduled: "Naplánováno", published: "Publikováno", rejected: "Vráceno k úpravě" };
const PROJECT_STATUSES = { planned: "Plánovaný", active: "Aktivní", paused: "Pozastavený", done: "Dokončený" };
const DOW = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

// ---------------------------------------------------------------------
//  Pomocníci
// ---------------------------------------------------------------------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" }) : "—");
const fmtDT = (d) => (d ? new Date(d).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Nenaplánováno");
const fmtTime = (d) => new Date(d).toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
const fmtMoney = (n) => (n || n === 0 ? Number(n).toLocaleString("cs-CZ") + " Kč" : "—");
const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " kB");
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const toLocalInput = (iso) => { if (!iso) return ""; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
const startOfWeek = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const statusBadge = (s) => `<span class="badge st-${s}">${STATUSES[s] || s}</span>`;
const netBadge = (n) => `<span class="net"><i style="background:${NETWORKS[n]?.color || "#999"}"></i>${NETWORKS[n]?.label || n}</span>`;
const options = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(typeof v === "object" ? v.label : v)}</option>`).join("");
const initials = (s) => String(s || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

function toast(msg, type = "") {
  const el = document.createElement("div");
  el.className = "toast " + type;
  el.textContent = msg;
  $("#toasts").append(el);
  setTimeout(() => el.remove(), type === "err" ? 6000 : 3200);
}
async function guarded(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg, "ok"); return r; }
  catch (e) { console.error(e); toast(e.message || String(e), "err"); throw e; }
}

function openModal({ title, body, footer = "", wide = false, onClose }) {
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
    <div class="modal-h"><h2>${title}</h2><div class="spacer"></div><button class="btn ghost sm" data-close aria-label="Zavřít">✕</button></div>
    <div class="modal-b">${body}</div>${footer ? `<div class="modal-f">${footer}</div>` : ""}</div>`;
  const close = () => { bg.remove(); document.removeEventListener("keydown", onKey); onClose?.(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  bg.addEventListener("mousedown", (e) => { if (e.target === bg) close(); });
  $$("[data-close]", bg).forEach((b) => b.addEventListener("click", close));
  document.body.append(bg);
  setTimeout(() => $("input:not([type=checkbox]),textarea,select", $(".modal-b", bg))?.focus(), 30);
  return { el: bg, close };
}
function confirmDialog(text, okLabel = "Smazat") {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal({
      title: "Potvrzení", body: `<p>${text}</p>`,
      footer: `<div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn danger solid" data-ok>${okLabel}</button>`,
      onClose: () => { if (!done) resolve(false); },
    });
    $("[data-ok]", m.el).onclick = () => { done = true; m.close(); resolve(true); };
  });
}

// Načtení obrázků/videí ze soukromého úložiště (podepsané URL)
async function hydrateMedia(root = document) {
  for (const el of $$("[data-media]", root)) {
    const path = el.dataset.media;
    if (!path) continue;
    el.removeAttribute("data-media");
    const url = await api.mediaUrl(path);
    if (url) { if (el.tagName === "A") el.href = url; else el.src = url; }
  }
}
const mediaTag = (m, cls = "") =>
  m.type?.startsWith("video") ? `<video data-media="${esc(m.path)}" class="${cls}" muted preload="metadata" playsinline></video>` : `<img data-media="${esc(m.path)}" class="${cls}" alt="${esc(m.name)}">`;

// ---------------------------------------------------------------------
//  Stav aplikace
// ---------------------------------------------------------------------
const S = {
  profile: null, isAdmin: false,
  clients: [], projects: [], plans: [], posts: [], profiles: [],
  clientId: localStorage.getItem("mp-client") || "all",
  projectId: localStorage.getItem("mp-project") || "all",
  cal: new Date(), calMode: "month", filters: { status: "", network: "", q: "", when: "upcoming" },
};
const clientOf = (projectId) => S.clients.find((c) => c.id === S.projects.find((p) => p.id === projectId)?.client_id);
const projectById = (id) => S.projects.find((p) => p.id === id);
const scopedProjects = () => S.projects.filter((p) => (S.clientId === "all" || p.client_id === S.clientId) && (S.projectId === "all" || p.id === S.projectId));
const scopedPosts = () => { const ids = new Set(scopedProjects().map((p) => p.id)); return S.posts.filter((p) => ids.has(p.project_id)); };
const scopedPlans = () => { const ids = new Set(scopedProjects().map((p) => p.id)); return S.plans.filter((p) => ids.has(p.project_id)); };

async function loadData() {
  const [clients, projects, plans, posts] = await Promise.all([
    api.list("clients", { order: ["name"] }),
    api.list("projects", { order: ["start_date"] }),
    api.list("media_plans", { order: ["period_start"] }),
    api.list("posts", { order: ["scheduled_at"] }),
  ]);
  Object.assign(S, { clients, projects, plans, posts });
  if (S.isAdmin) S.profiles = await api.list("profiles", { order: ["full_name"] });
  if (!S.isAdmin) S.clientId = S.profile.client_id || "all";
  if (S.clientId !== "all" && !clients.find((c) => c.id === S.clientId)) S.clientId = "all";
  if (S.projectId !== "all" && !scopedProjects().length) S.projectId = "all";
}

// ---------------------------------------------------------------------
//  Přihlášení
// ---------------------------------------------------------------------
function renderLogin() {
  $("#root").innerHTML = `
  <div class="login-wrap"><div class="login-card">
    <div class="logo"><div class="mark">✦</div>Marketingový portál</div>
    <h1>Přihlášení</h1>
    <p class="muted" style="margin-top:-4px">Správa kampaní, mediaplánů a příspěvků na sociálních sítích.</p>
    <form id="loginForm">
      <label class="field">E-mail<input type="email" name="email" required autocomplete="username"></label>
      <label class="field">Heslo<input type="password" name="password" required autocomplete="current-password"></label>
      <button class="btn primary" style="justify-content:center">Přihlásit se</button>
      ${isDemo ? "" : `<a href="#" id="forgot" class="small" style="text-align:center">Zapomenuté heslo?</a>`}
    </form>
    ${isDemo ? `<div class="demo-box"><b>DEMO režim</b> – portál zatím není napojený na databázi, data se ukládají jen v tomto prohlížeči.
      <div class="row"><button class="btn sm" data-demo="admin@demo.cz">Vstoupit jako administrátorka</button><button class="btn sm" data-demo="klient@demo.cz">Vstoupit jako klient</button></div>
      <div class="small muted" style="margin-top:6px">Účty: admin@demo.cz / klient@demo.cz, heslo demo1234</div></div>` : ""}
  </div></div>`;
  $("#loginForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    await guarded(() => api.signIn(f.get("email"), f.get("password")));
    boot();
  };
  $$("[data-demo]").forEach((b) => (b.onclick = async () => { await api.signIn(b.dataset.demo, "demo1234"); boot(); }));
  const forgot = $("#forgot");
  if (forgot) forgot.onclick = async (e) => {
    e.preventDefault();
    const email = $("#loginForm [name=email]").value;
    if (!email) return toast("Nejprve vyplňte e-mail.", "err");
    await guarded(() => api.resetPassword(email), "Odkaz pro nastavení nového hesla byl odeslán e-mailem.");
  };
}

function passwordModal(title = "Změna hesla") {
  const m = openModal({
    title,
    body: `<form id="pwForm" class="grid"><label class="field">Nové heslo<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>
      <label class="field">Nové heslo znovu<input type="password" name="pw2" minlength="8" required autocomplete="new-password"></label></form>`,
    footer: `<div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn primary" form="pwForm">Uložit heslo</button>`,
  });
  $("#pwForm", m.el).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (f.get("pw") !== f.get("pw2")) return toast("Hesla se neshodují.", "err");
    await guarded(() => api.changePassword(f.get("pw")), "Heslo bylo změněno.");
    m.close();
  };
}

// ---------------------------------------------------------------------
//  Rozvržení
// ---------------------------------------------------------------------
const NAV = [
  ["dashboard", "📊", "Přehled"],
  ["calendar", "📅", "Kalendář"],
  ["posts", "📝", "Příspěvky"],
  ["plans", "🗂️", "Mediaplány"],
  ["projects", "🎯", "Projekty"],
  ["clients", "👥", "Klienti", true],
  ["settings", "⚙️", "Nastavení"],
];

function renderShell() {
  const p = S.profile;
  $("#root").innerHTML = `
  <div class="app">
    <aside class="sidebar" id="sidebar">
      <div class="logo"><div class="mark">✦</div>Marketingový portál</div>
      <nav class="nav">${NAV.filter((n) => !n[3] || S.isAdmin).map(([id, ico, label]) => `<a href="#/${id}" data-nav="${id}"><span class="ico">${ico}</span>${label}</a>`).join("")}</nav>
      <div class="foot"><b>${esc(p.full_name || p.email)}</b>${S.isAdmin ? "Administrátor" : "Klient"}
        <div class="row" style="margin-top:8px;gap:6px"><button class="btn sm" id="btnPw">Heslo</button><button class="btn sm" id="btnLogout">Odhlásit</button></div></div>
    </aside>
    <div class="main">
      ${isDemo ? `<div class="demo-banner">DEMO režim – data jsou uložena jen v tomto prohlížeči a e-maily se neodesílají. <a href="#" id="resetDemo">Obnovit ukázková data</a></div>` : ""}
      <header class="topbar">
        <button class="btn ghost menu-btn" id="menuBtn" aria-label="Menu">☰</button>
        <div class="switcher" id="switcher"></div>
        <div class="spacer"></div>
        ${S.isAdmin ? `<button class="btn primary" id="quickPost">＋ Nový příspěvek</button>` : ""}
      </header>
      <main class="content" id="view"></main>
    </div>
  </div>`;
  $("#btnLogout").onclick = async () => { await api.signOut(); location.hash = ""; boot(); };
  $("#btnPw").onclick = () => passwordModal();
  $("#menuBtn").onclick = () => $("#sidebar").classList.toggle("open");
  $("#quickPost") && ($("#quickPost").onclick = () => postModal(null));
  $("#resetDemo") && ($("#resetDemo").onclick = (e) => { e.preventDefault(); api.resetDemo(); location.reload(); });
  renderSwitcher();
}

function renderSwitcher() {
  const el = $("#switcher");
  const client = S.clients.find((c) => c.id === S.clientId);
  const projs = S.projects.filter((p) => S.clientId === "all" || p.client_id === S.clientId);
  el.innerHTML = `
    <span class="dot" style="background:${client?.color || "#c7c9da"}"></span>
    ${S.isAdmin
      ? `<select class="inline" id="swClient" aria-label="Klient"><option value="all">Všichni klienti</option>${S.clients.map((c) => `<option value="${c.id}" ${c.id === S.clientId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`
      : `<b>${esc(client?.name || "")}</b>`}
    <select class="inline" id="swProject" aria-label="Projekt"><option value="all">Všechny projekty</option>${projs.map((p) => `<option value="${p.id}" ${p.id === S.projectId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>`;
  $("#swClient") && ($("#swClient").onchange = (e) => setScope(e.target.value, "all"));
  $("#swProject").onchange = (e) => setScope(S.clientId, e.target.value);
}
function setScope(clientId, projectId) {
  S.clientId = clientId; S.projectId = projectId;
  localStorage.setItem("mp-client", clientId); localStorage.setItem("mp-project", projectId);
  renderSwitcher(); route();
}

// ---------------------------------------------------------------------
//  Router
// ---------------------------------------------------------------------
async function route() {
  const [, view = "dashboard", arg] = (location.hash || "#/dashboard").split("/");
  $$("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === view));
  $("#sidebar")?.classList.remove("open");
  const v = $("#view");
  if (!v) return;
  const views = { dashboard: viewDashboard, calendar: viewCalendar, posts: viewPosts, plans: arg ? () => viewPlanDetail(arg) : viewPlans, projects: viewProjects, clients: viewClients, settings: viewSettings };
  if (view === "clients" && !S.isAdmin) return (location.hash = "#/dashboard");
  await (views[view] || viewDashboard)(v);
  hydrateMedia(v);
}
async function refresh() { await loadData(); renderSwitcher(); await route(); }

// ---------------------------------------------------------------------
//  Přehled
// ---------------------------------------------------------------------
function timeline(posts, empty = "Žádné příspěvky") {
  if (!posts.length) return `<div class="empty">${empty}</div>`;
  return `<div class="timeline">${posts.map((p) => {
    const d = p.scheduled_at ? new Date(p.scheduled_at) : null;
    const c = clientOf(p.project_id);
    return `<div class="tl-item" data-post="${p.id}">
      <div class="tl-date">${d ? `<b>${d.getDate()}. ${d.getMonth() + 1}.</b>${d.toLocaleDateString("cs-CZ", { weekday: "short" })} ${fmtTime(d)}` : "<b>—</b>bez data"}</div>
      <div><div class="tl-title">${esc(p.title)}</div>
        <div class="row small" style="gap:8px;margin-top:3px">${netBadge(p.network)} <span class="muted">${FORMATS[p.format] || ""}</span> ${statusBadge(p.status)}
        ${S.isAdmin && S.clientId === "all" ? `<span class="muted"><span class="color-dot" style="background:${c?.color}"></span> ${esc(c?.name)}</span>` : ""}</div></div>
    </div>`;
  }).join("")}</div>`;
}
function bindPostClicks(root) { $$("[data-post]", root).forEach((el) => (el.onclick = (e) => { e.stopPropagation(); postModal(S.posts.find((p) => p.id === el.dataset.post)); })); }

function viewDashboard(v) {
  const posts = scopedPosts();
  const now = new Date();
  const wk0 = startOfWeek(now), wk1 = addDays(wk0, 7);
  const m0 = new Date(now.getFullYear(), now.getMonth(), 1), m1 = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const inRange = (p, a, b) => p.scheduled_at && new Date(p.scheduled_at) >= a && new Date(p.scheduled_at) < b;
  const thisWeek = posts.filter((p) => inRange(p, wk0, wk1));
  const review = posts.filter((p) => p.status === "review");
  const publishedMonth = posts.filter((p) => p.status === "published" && inRange(p, m0, m1));
  const upcoming = posts.filter((p) => p.scheduled_at && new Date(p.scheduled_at) >= now && p.status !== "published").slice(0, 8);
  const monthPosts = posts.filter((p) => inRange(p, m0, m1));
  const byNet = Object.keys(NETWORKS).map((n) => [n, monthPosts.filter((p) => p.network === n).length]).filter(([, c]) => c);
  const max = Math.max(1, ...byNet.map(([, c]) => c));
  const byStatus = Object.keys(STATUSES).map((s) => [s, posts.filter((p) => p.status === s).length]).filter(([, c]) => c);
  const client = S.clients.find((c) => c.id === S.clientId);
  const greet = now.getHours() < 12 ? "Dobré ráno" : now.getHours() < 18 ? "Dobré odpoledne" : "Dobrý večer";

  v.innerHTML = `
  <div class="page-head"><div><h1>${greet}, ${esc((S.profile.full_name || "").split(" ")[0])}</h1>
    <div class="muted">${client ? esc(client.name) : S.isAdmin ? "Přehled všech klientů" : ""} · ${now.toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" })}</div></div></div>
  ${!S.isAdmin && review.length ? `<div class="card" style="border-color:#f3d27a;background:#fffbea;margin-bottom:16px"><h3>⏳ Čeká na vaše schválení (${review.length})</h3>${timeline(review)}</div>` : ""}
  <div class="grid grid-4" style="margin-bottom:16px">
    <div class="card stat"><span class="ico">📅</span><span class="num">${thisWeek.length}</span><span class="lbl">Příspěvků tento týden</span></div>
    <div class="card stat"><span class="ico">⏳</span><span class="num">${review.length}</span><span class="lbl">Ke schválení</span></div>
    <div class="card stat"><span class="ico">✅</span><span class="num">${publishedMonth.length}</span><span class="lbl">Publikováno tento měsíc</span></div>
    <div class="card stat"><span class="ico">🎯</span><span class="num">${scopedProjects().filter((p) => p.status === "active").length}</span><span class="lbl">Aktivních projektů</span></div>
  </div>
  <div class="grid grid-2">
    <div class="card"><div class="row"><h3>Nadcházející příspěvky</h3><div class="spacer"></div><a href="#/calendar" class="small">Kalendář →</a></div>${timeline(upcoming, "Žádné naplánované příspěvky")}</div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>Sítě – tento měsíc</h3>${byNet.length ? `<div class="bars">${byNet.map(([n, c]) => `<div class="bar-row"><span>${NETWORKS[n].label}</span><div class="bar"><i style="width:${(c / max) * 100}%;background:${NETWORKS[n].color}"></i></div><b>${c}</b></div>`).join("")}</div>` : `<div class="empty">Tento měsíc zatím nic</div>`}</div>
      <div class="card"><h3>Stav příspěvků</h3><div class="row">${byStatus.map(([s, c]) => `${statusBadge(s)}<b style="margin-right:8px">${c}</b>`).join("") || `<span class="muted">Zatím žádné příspěvky</span>`}</div></div>
    </div>
  </div>
  ${S.isAdmin && S.clientId === "all" ? `<h2 style="margin-top:26px">Klienti</h2><div class="grid grid-3">${S.clients.map((c) => {
    const pids = new Set(S.projects.filter((p) => p.client_id === c.id).map((p) => p.id));
    const cp = S.posts.filter((p) => pids.has(p.project_id));
    const next = cp.find((p) => p.scheduled_at && new Date(p.scheduled_at) >= now && p.status !== "published");
    return `<div class="card click" data-client="${c.id}"><h3><span class="color-dot" style="background:${c.color}"></span>${esc(c.name)}</h3>
      <div class="muted small">${pids.size} projekty · ${cp.length} příspěvků · ${cp.filter((p) => p.status === "review").length} ke schválení</div>
      <div class="small" style="margin-top:8px">${next ? `Další: <b>${esc(next.title)}</b> – ${fmtDT(next.scheduled_at)}` : `<span class="muted">Nic naplánováno</span>`}</div></div>`;
  }).join("") || `<div class="empty">Zatím žádní klienti. <a href="#/clients">Přidat klienta</a></div>`}</div>` : ""}`;
  bindPostClicks(v);
  $$("[data-client]", v).forEach((el) => (el.onclick = () => setScope(el.dataset.client, "all")));
}

// ---------------------------------------------------------------------
//  Kalendář
// ---------------------------------------------------------------------
function viewCalendar(v) {
  const posts = scopedPosts().filter((p) => !S.filters.network || p.network === S.filters.network);
  const ref = S.cal;
  let days, title;
  if (S.calMode === "week") {
    const s = startOfWeek(ref);
    days = [...Array(7)].map((_, i) => addDays(s, i));
    title = `${fmtDate(days[0])} – ${fmtDate(days[6])}`;
  } else {
    const first = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const s = startOfWeek(first);
    const last = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    const n = Math.ceil(((last - s) / 864e5 + 1) / 7) * 7;
    days = [...Array(n)].map((_, i) => addDays(s, i));
    title = ref.toLocaleDateString("cs-CZ", { month: "long", year: "numeric" });
  }
  const byDay = {};
  posts.forEach((p) => { if (p.scheduled_at) (byDay[dayKey(p.scheduled_at)] ||= []).push(p); });
  const today = dayKey(new Date());
  const unscheduled = posts.filter((p) => !p.scheduled_at);
  const showClient = S.isAdmin && S.clientId === "all";

  v.innerHTML = `
  <div class="page-head"><h1>Obsahový kalendář</h1></div>
  <div class="cal-head">
    <button class="btn sm" id="calPrev" aria-label="Předchozí">‹</button><button class="btn sm" id="calToday">Dnes</button><button class="btn sm" id="calNext" aria-label="Další">›</button>
    <h2>${title}</h2><div class="spacer"></div>
    <select class="inline" id="calNet"><option value="">Všechny sítě</option>${options(NETWORKS, S.filters.network)}</select>
    <div class="row" style="gap:0"><button class="btn sm ${S.calMode === "month" ? "primary" : ""}" data-mode="month">Měsíc</button><button class="btn sm ${S.calMode === "week" ? "primary" : ""}" data-mode="week">Týden</button></div>
  </div>
  <div class="cal ${S.calMode}">
    ${DOW.map((d) => `<div class="dow">${d}</div>`).join("")}
    ${days.map((d) => {
      const k = dayKey(d);
      const other = S.calMode === "month" && d.getMonth() !== ref.getMonth();
      return `<div class="day ${other ? "other" : ""} ${k === today ? "today" : ""} ${S.isAdmin ? "addable" : ""}" data-day="${k}" title="${S.isAdmin ? "Klikněte pro nový příspěvek" : ""}">
        <span class="dnum">${d.getDate()}</span>
        ${(byDay[k] || []).map((p) => `<div class="chip" style="--c:${NETWORKS[p.network]?.color}" data-post="${p.id}" ${S.isAdmin ? 'draggable="true"' : ""}>
          <span class="ct">${fmtTime(p.scheduled_at)} ${esc(p.title)}</span>
          <span class="cm">${NETWORKS[p.network]?.label} · ${STATUSES[p.status]}${showClient ? " · " + esc(clientOf(p.project_id)?.name || "") : ""}</span></div>`).join("")}
      </div>`;
    }).join("")}
  </div>
  <div class="legend small">${Object.entries(NETWORKS).filter(([k]) => k !== "other").map(([k]) => netBadge(k)).join("")}
    ${S.isAdmin ? `<span class="muted">· Příspěvky lze přetáhnout na jiný den.</span>` : ""}</div>
  ${unscheduled.length ? `<div class="card" style="margin-top:18px"><h3>Nenaplánované (${unscheduled.length})</h3>${timeline(unscheduled)}</div>` : ""}`;

  const shift = (dir) => {
    if (S.calMode === "week") S.cal = addDays(S.cal, dir * 7);
    else S.cal = new Date(S.cal.getFullYear(), S.cal.getMonth() + dir, 1);
    viewCalendar(v); hydrateMedia(v);
  };
  $("#calPrev").onclick = () => shift(-1);
  $("#calNext").onclick = () => shift(1);
  $("#calToday").onclick = () => { S.cal = new Date(); viewCalendar(v); };
  $("#calNet").onchange = (e) => { S.filters.network = e.target.value; viewCalendar(v); };
  $$("[data-mode]", v).forEach((b) => (b.onclick = () => { S.calMode = b.dataset.mode; viewCalendar(v); }));
  bindPostClicks(v);

  if (S.isAdmin) {
    $$(".day", v).forEach((day) => {
      day.onclick = (e) => { if (e.target.closest(".chip")) return; postModal(null, { date: day.dataset.day }); };
      day.ondragover = (e) => { e.preventDefault(); day.classList.add("drop"); };
      day.ondragleave = () => day.classList.remove("drop");
      day.ondrop = async (e) => {
        e.preventDefault(); day.classList.remove("drop");
        const post = S.posts.find((p) => p.id === e.dataTransfer.getData("text/plain"));
        if (!post) return;
        const old = new Date(post.scheduled_at);
        const [y, m, d] = day.dataset.day.split("-").map(Number);
        const nd = new Date(y, m - 1, d, old.getHours(), old.getMinutes());
        await guarded(() => api.update("posts", post.id, { scheduled_at: nd.toISOString(), reminder_sent_at: null }), "Příspěvek přesunut na " + fmtDate(nd));
        await refresh();
      };
    });
    $$(".chip", v).forEach((c) => (c.ondragstart = (e) => e.dataTransfer.setData("text/plain", c.dataset.post)));
  }
}

// ---------------------------------------------------------------------
//  Seznam příspěvků
// ---------------------------------------------------------------------
function filteredPosts() {
  const f = S.filters, now = new Date(), q = f.q.trim().toLowerCase();
  let list = scopedPosts().filter((p) =>
    (!f.status || p.status === f.status) && (!f.network || p.network === f.network) &&
    (!q || `${p.title} ${p.content} ${p.hashtags}`.toLowerCase().includes(q)) &&
    (f.when === "all" || (f.when === "upcoming" ? !p.scheduled_at || new Date(p.scheduled_at) >= addDays(now, -1) : p.scheduled_at && new Date(p.scheduled_at) < now)));
  if (f.when === "past") list = list.reverse();
  return list;
}
function viewPosts(v) {
  v.innerHTML = `
  <div class="page-head"><h1>Příspěvky</h1><div class="spacer"></div>
    <button class="btn" id="csv">⬇ Export CSV</button>${S.isAdmin ? `<button class="btn primary" id="newPost">＋ Nový příspěvek</button>` : ""}</div>
  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <input id="fq" placeholder="Hledat v textu…" style="max-width:240px" value="${esc(S.filters.q)}">
      <select class="inline" id="fwhen">${options({ upcoming: "Nadcházející", past: "Proběhlé", all: "Vše" }, S.filters.when)}</select>
      <select class="inline" id="fstatus"><option value="">Všechny stavy</option>${options(STATUSES, S.filters.status)}</select>
      <select class="inline" id="fnet"><option value="">Všechny sítě</option>${options(NETWORKS, S.filters.network)}</select>
    </div>
    <div class="table-wrap" id="postTable"></div>
  </div>`;
  const draw = () => {
    const list = filteredPosts();
    $("#postTable").innerHTML = list.length ? `<table class="t"><thead><tr><th></th><th>Příspěvek</th><th>Síť</th><th>Formát</th><th>Publikace</th><th>Stav</th></tr></thead><tbody>
      ${list.map((p) => { const c = clientOf(p.project_id); return `<tr class="click" data-post="${p.id}">
        <td>${p.media?.[0] ? mediaTag(p.media[0], "thumb") : `<div class="thumb">📝</div>`}</td>
        <td><b>${esc(p.title)}</b><div class="small muted">${esc(c?.name || "")} · ${esc(projectById(p.project_id)?.name || "")}${p.media?.length > 1 ? ` · ${p.media.length} médií` : ""}</div></td>
        <td>${netBadge(p.network)}</td><td>${FORMATS[p.format] || ""}</td><td>${fmtDT(p.scheduled_at)}</td><td>${statusBadge(p.status)}</td></tr>`; }).join("")}
      </tbody></table>` : `<div class="empty"><div class="big">🗒️</div>Žádné příspěvky neodpovídají filtru.</div>`;
    bindPostClicks($("#postTable")); hydrateMedia($("#postTable"));
  };
  draw();
  $("#fq").oninput = (e) => { S.filters.q = e.target.value; draw(); };
  $("#fwhen").onchange = (e) => { S.filters.when = e.target.value; draw(); };
  $("#fstatus").onchange = (e) => { S.filters.status = e.target.value; draw(); };
  $("#fnet").onchange = (e) => { S.filters.network = e.target.value; draw(); };
  $("#newPost") && ($("#newPost").onclick = () => postModal(null));
  $("#csv").onclick = () => {
    const rows = [["Klient", "Projekt", "Název", "Síť", "Formát", "Datum publikace", "Stav", "Text", "Hashtagy"]];
    filteredPosts().forEach((p) => rows.push([clientOf(p.project_id)?.name, projectById(p.project_id)?.name, p.title, NETWORKS[p.network]?.label, FORMATS[p.format], fmtDT(p.scheduled_at), STATUSES[p.status], p.content, p.hashtags]));
    const csv = "﻿" + rows.map((r) => r.map((x) => `"${String(x ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `prispevky-${dayKey(new Date())}.csv`; a.click();
  };
}

// ---------------------------------------------------------------------
//  Detail / editor příspěvku
// ---------------------------------------------------------------------
function previewHTML(d, client) {
  const text = esc(d.content || "").replace(/(#[\p{L}\d_]+)/gu, '<span class="hs">$1</span>');
  const tags = esc(d.hashtags || "").replace(/(#[\p{L}\d_]+)/gu, '<span class="hs">$1</span>');
  const m = d.media?.[0];
  return `<div class="preview-label">Náhled – ${NETWORKS[d.network]?.label || ""} · ${FORMATS[d.format] || ""}</div>
    <div class="preview"><div class="ph"><div class="av" style="background:${client?.color || "#6366f1"}">${initials(client?.name)}</div>
      <div><b>${esc(client?.name || "Klient")}</b><div class="small muted">${d.scheduled_at ? fmtDT(d.scheduled_at) : "nenaplánováno"}</div></div></div>
      ${m ? `<div class="pm">${m.type?.startsWith("video") ? `<video data-media="${esc(m.path)}" controls playsinline></video>` : `<img data-media="${esc(m.path)}" alt="">`}${d.media.length > 1 ? `<span class="count">1/${d.media.length}</span>` : ""}</div>` : ""}
      <div class="pt">${text || `<span class="muted">Text příspěvku…</span>`}${tags ? "\n\n" + tags : ""}</div></div>`;
}

async function commentsHTML(postId) {
  const list = await api.list("post_comments", { eq: { post_id: postId }, order: ["created_at"] });
  return `<h3 style="margin-top:20px">💬 Komentáře</h3>
    <div class="comments">${list.map((c) => `<div class="comment ${c.author_id === S.profile.id ? "mine" : ""}"><div class="meta"><b>${esc(c.author_name || "")}</b> · ${fmtDT(c.created_at)}</div>${esc(c.body).replace(/\n/g, "<br>")}</div>`).join("") || `<div class="muted small">Zatím žádné komentáře.</div>`}</div>
    <div class="row" style="margin-top:10px;align-items:flex-start"><textarea id="newComment" placeholder="Napište komentář…" style="min-height:44px;flex:1"></textarea><button class="btn" id="addComment">Odeslat</button></div>`;
}
function bindComments(root, post) {
  const btn = $("#addComment", root);
  if (!btn) return;
  btn.onclick = async () => {
    const body = $("#newComment", root).value.trim();
    if (!body) return;
    await guarded(() => api.insert("post_comments", { post_id: post.id, body, author_name: S.profile.full_name || S.profile.email }));
    api.notify(post.id, "comment").catch((e) => console.warn("notify", e));
    $("#commentsBox", root).innerHTML = await commentsHTML(post.id);
    bindComments(root, post);
    toast("Komentář odeslán", "ok");
  };
}

async function postModal(post, preset = {}) {
  if (!S.isAdmin) return clientPostModal(post);
  const isNew = !post;
  if (isNew && !S.projects.length) return toast("Nejprve vytvořte klienta a projekt.", "err");
  const projs = S.projects.filter((p) => S.clientId === "all" || p.client_id === S.clientId);
  const defProject = S.projectId !== "all" ? S.projectId : preset.project_id || projs[0]?.id || S.projects[0].id;
  const defDate = preset.date ? new Date(preset.date + "T10:00").toISOString() : null;
  const d = post ? JSON.parse(JSON.stringify(post)) : {
    id: uid(), project_id: defProject, media_plan_id: preset.media_plan_id || null, title: "", content: "", hashtags: "",
    network: "instagram", format: "post", scheduled_at: defDate, status: "draft", media: [],
  };
  const uploaded = [];
  const note = isNew ? "" : await api.getNote(d.id).catch(() => "");
  const projectOptions = () => S.clients.map((c) => {
    const ps = S.projects.filter((p) => p.client_id === c.id);
    return ps.length ? `<optgroup label="${esc(c.name)}">${ps.map((p) => `<option value="${p.id}" ${p.id === d.project_id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</optgroup>` : "";
  }).join("");
  const planOptions = () => `<option value="">— bez mediaplánu —</option>` + S.plans.filter((p) => p.project_id === d.project_id).map((p) => `<option value="${p.id}" ${p.id === d.media_plan_id ? "selected" : ""}>${esc(p.title)}</option>`).join("");

  const m = openModal({
    wide: true, title: isNew ? "Nový příspěvek" : "Upravit příspěvek",
    body: `<div class="post-layout"><div>
      <form id="postForm" class="form-grid">
        <label class="field full">Název (interní)<input name="title" required value="${esc(d.title)}" placeholder="např. Představení nového menu"></label>
        <label class="field">Projekt<select name="project_id">${projectOptions()}</select></label>
        <label class="field">Mediaplán<select name="media_plan_id">${planOptions()}</select></label>
        <label class="field">Sociální síť<select name="network">${options(NETWORKS, d.network)}</select></label>
        <label class="field">Formát<select name="format">${options(FORMATS, d.format)}</select></label>
        <label class="field">Datum a čas publikace<input type="datetime-local" name="scheduled_at" value="${toLocalInput(d.scheduled_at)}"></label>
        <label class="field">Stav<select name="status">${options(STATUSES, d.status)}</select></label>
        <label class="field full">Text příspěvku<textarea name="content" rows="7" placeholder="Co chcete sdělit?">${esc(d.content)}</textarea><div class="counter" id="counter"></div></label>
        <label class="field full">Hashtagy<input name="hashtags" value="${esc(d.hashtags)}" placeholder="#kava #praha"></label>
        <div class="full"><div class="field" style="margin-bottom:6px"><b>Fotografie a videa</b></div>
          <div class="dropzone" id="dz">📎 Přetáhněte sem fotky nebo krátká videa, nebo klikněte pro výběr<div class="small">JPG, PNG, GIF, MP4, MOV · max. ${MAX_UPLOAD_MB} MB na soubor</div></div>
          <input type="file" id="fileIn" accept="image/*,video/*" multiple hidden>
          <div class="media-grid" id="mediaGrid"></div></div>
        <label class="field full">Interní poznámka <span class="hint">vidíte jen vy, klient ne</span><textarea name="note" rows="2">${esc(note)}</textarea></label>
        <label class="check full"><input type="checkbox" id="notifyChk" ${d.status === "review" && (isNew || post.status !== "review") ? "checked" : ""}> Po uložení poslat klientovi e-mail <span class="muted small" id="notifyHint"></span></label>
      </form>
      ${isNew ? "" : `<div id="commentsBox">${await commentsHTML(d.id)}</div>`}
    </div><div><div id="preview"></div></div></div>`,
    footer: `${isNew ? "" : `<button class="btn danger" id="delPost">Smazat</button><button class="btn" id="dupPost">Duplikovat</button>`}
      <div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn primary" form="postForm">Uložit</button>`,
    onClose: () => { if (!saved) uploaded.forEach((u) => api.removeMedia(u.path)); },
  });
  let saved = false;
  const f = $("#postForm", m.el);
  const read = () => {
    const fd = new FormData(f);
    Object.assign(d, { title: fd.get("title"), project_id: fd.get("project_id"), media_plan_id: fd.get("media_plan_id") || null, network: fd.get("network"), format: fd.get("format"), scheduled_at: fromLocalInput(fd.get("scheduled_at")), status: fd.get("status"), content: fd.get("content"), hashtags: fd.get("hashtags") });
  };
  const update = () => {
    read();
    const len = (d.content + (d.hashtags ? "\n\n" + d.hashtags : "")).length;
    const lim = NETWORKS[d.network].limit;
    const c = $("#counter", m.el);
    c.textContent = `${len} / ${lim.toLocaleString("cs-CZ")} znaků (${NETWORKS[d.network].label})`;
    c.classList.toggle("over", len > lim);
    $("#preview", m.el).innerHTML = previewHTML(d, clientOf(d.project_id));
    hydrateMedia($("#preview", m.el));
    const cl = clientOf(d.project_id);
    $("#notifyHint", m.el).textContent = cl?.notification_emails?.length ? `(${cl.notification_emails.join(", ")})` : "(klient nemá nastavený e-mail)";
  };
  const drawMedia = () => {
    $("#mediaGrid", m.el).innerHTML = d.media.map((x, i) => `<div class="media-item" title="${esc(x.name)} · ${fmtSize(x.size || 0)}">${mediaTag(x)}${x.type?.startsWith("video") ? `<span class="vbadge">▶ video</span>` : ""}<button type="button" class="rm" data-rm="${i}" aria-label="Odebrat">✕</button></div>`).join("");
    $$("[data-rm]", m.el).forEach((b) => (b.onclick = () => { d.media.splice(+b.dataset.rm, 1); drawMedia(); update(); }));
    hydrateMedia($("#mediaGrid", m.el));
  };
  const addFiles = async (files) => {
    const cid = clientOf(d.project_id)?.id;
    for (const file of files) {
      if (!/^(image|video)\//.test(file.type)) { toast(`${file.name}: podporovány jsou jen obrázky a videa.`, "err"); continue; }
      if (file.size > MAX_UPLOAD_MB * 1048576) { toast(`${file.name} je větší než ${MAX_UPLOAD_MB} MB.`, "err"); continue; }
      const ph = document.createElement("div");
      ph.className = "media-item"; ph.innerHTML = `<div class="prog">Nahrávám…</div>`;
      $("#mediaGrid", m.el).append(ph);
      try {
        const meta = await api.upload(cid, d.id, file);
        uploaded.push(meta); d.media.push(meta);
      } catch (e) { toast(`Nahrání ${file.name} selhalo: ${e.message}`, "err"); }
    }
    drawMedia(); update();
  };
  const dz = $("#dz", m.el), fi = $("#fileIn", m.el);
  dz.onclick = () => fi.click();
  fi.onchange = () => { addFiles([...fi.files]); fi.value = ""; };
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("over"); };
  dz.ondragleave = () => dz.classList.remove("over");
  dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("over"); addFiles([...e.dataTransfer.files]); };
  f.oninput = update;
  f.elements.project_id.onchange = () => { read(); f.elements.media_plan_id.innerHTML = planOptions(); update(); };
  f.elements.status.onchange = () => { if (f.elements.status.value === "review") $("#notifyChk", m.el).checked = true; update(); };
  drawMedia(); update();
  if (!isNew) bindComments(m.el, d);

  f.onsubmit = async (e) => {
    e.preventDefault(); read();
    const row = { project_id: d.project_id, media_plan_id: d.media_plan_id, title: d.title, content: d.content, hashtags: d.hashtags, network: d.network, format: d.format, scheduled_at: d.scheduled_at, status: d.status, media: d.media };
    if (!isNew && post.scheduled_at !== d.scheduled_at) row.reminder_sent_at = null;
    await guarded(async () => {
      if (isNew) await api.insert("posts", { id: d.id, ...row });
      else await api.update("posts", d.id, row);
      const newNote = new FormData(f).get("note");
      if (newNote !== note) await api.setNote(d.id, newNote);
      // odstranit z úložiště soubory, které uživatel odebral
      (post?.media || []).filter((x) => !d.media.find((y) => y.path === x.path)).forEach((x) => api.removeMedia(x.path));
    });
    saved = true;
    if ($("#notifyChk", m.el).checked) {
      try {
        const r = await api.notify(d.id, d.status === "review" ? "new" : "status");
        toast(r?.skipped ? "E-mail neodeslán (klient má notifikace vypnuté nebo nemá e-mail)." : r?.ok === false ? "E-mail se nepodařilo odeslat: " + r.error : "Klientovi byl odeslán e-mail.", r?.ok === false ? "err" : "ok");
      } catch (err) { toast("E-mail se nepodařilo odeslat: " + err.message, "err"); }
    } else toast("Příspěvek uložen", "ok");
    m.close(); refresh();
  };
  $("#delPost", m.el) && ($("#delPost", m.el).onclick = async () => {
    if (!(await confirmDialog(`Opravdu smazat příspěvek „${esc(d.title)}“?`))) return;
    await guarded(() => api.remove("posts", d.id), "Příspěvek smazán");
    (post.media || []).forEach((x) => api.removeMedia(x.path));
    saved = true; m.close(); refresh();
  });
  $("#dupPost", m.el) && ($("#dupPost", m.el).onclick = () => {
    m.close();
    const copy = { ...post, id: undefined, title: post.title + " (kopie)", status: "draft", media: [] };
    postModalFrom(copy);
  });
}
// Duplikace: otevře editor s předvyplněnými hodnotami (média se nekopírují)
async function postModalFrom(tpl) {
  await postModal(null, { project_id: tpl.project_id, media_plan_id: tpl.media_plan_id });
  const f = $("#postForm");
  if (!f) return;
  for (const k of ["title", "content", "hashtags", "network", "format", "media_plan_id"]) if (f.elements[k] && tpl[k] != null) f.elements[k].value = tpl[k];
  f.elements.scheduled_at.value = toLocalInput(tpl.scheduled_at);
  f.dispatchEvent(new Event("input"));
}

async function clientPostModal(post) {
  const client = clientOf(post.project_id);
  const m = openModal({
    wide: true, title: esc(post.title),
    body: `<div class="post-layout"><div>
      <div class="grid grid-2" style="gap:10px;margin-bottom:14px">
        <div><div class="small muted">Projekt</div><b>${esc(projectById(post.project_id)?.name || "")}</b></div>
        <div><div class="small muted">Stav</div>${statusBadge(post.status)}</div>
        <div><div class="small muted">Síť / formát</div>${netBadge(post.network)} · ${FORMATS[post.format]}</div>
        <div><div class="small muted">Publikace</div><b>${fmtDT(post.scheduled_at)}</b></div>
      </div>
      ${post.media?.length ? `<div class="small muted">Média (${post.media.length})</div><div class="media-grid">${post.media.map((x) => `<a class="media-item" data-media="${esc(x.path)}" target="_blank" rel="noopener" title="Otevřít ${esc(x.name)}">${mediaTag(x)}${x.type?.startsWith("video") ? `<span class="vbadge">▶ video</span>` : ""}</a>`).join("")}</div>` : ""}
      ${post.status === "review" ? `<div class="card" style="margin-top:16px;background:#fffbea;border-color:#f3d27a"><h3>Schválení příspěvku</h3>
        <textarea id="reviewNote" placeholder="Volitelný komentář (např. co upravit)…" style="min-height:60px"></textarea>
        <div class="row" style="margin-top:10px"><button class="btn success" id="approve">✓ Schválit</button><button class="btn danger" id="reject">↺ Vrátit k úpravě</button></div></div>` : ""}
      <div id="commentsBox">${await commentsHTML(post.id)}</div>
    </div><div>${previewHTML(post, client)}</div></div>`,
    footer: `<div class="spacer"></div><button class="btn" data-close>Zavřít</button>`,
  });
  bindComments(m.el, post);
  const review = async (status) => {
    const note = $("#reviewNote", m.el).value.trim();
    if (status === "rejected" && !note) return toast("Napište prosím, co je potřeba upravit.", "err");
    await guarded(() => api.reviewPost(post.id, status, note), status === "approved" ? "Příspěvek schválen, děkujeme!" : "Příspěvek vrácen k úpravě");
    api.notify(post.id, "status").catch((e) => console.warn("notify", e));
    m.close(); refresh();
  };
  $("#approve", m.el) && ($("#approve", m.el).onclick = () => review("approved"));
  $("#reject", m.el) && ($("#reject", m.el).onclick = () => review("rejected"));
  hydrateMedia(m.el);
}

// ---------------------------------------------------------------------
//  Mediaplány
// ---------------------------------------------------------------------
function planCard(pl) {
  const posts = S.posts.filter((p) => p.media_plan_id === pl.id);
  const done = posts.filter((p) => p.status === "published").length;
  const pr = projectById(pl.project_id), c = clientOf(pl.project_id);
  return `<div class="card click" data-plan="${pl.id}">
    <h3><span class="color-dot" style="background:${c?.color}"></span>${esc(pl.title)}</h3>
    <div class="small muted">${esc(c?.name || "")} · ${esc(pr?.name || "")}</div>
    <div class="small" style="margin:8px 0">${fmtDate(pl.period_start)} – ${fmtDate(pl.period_end)} · rozpočet ${fmtMoney(pl.budget)}</div>
    <div class="tags" style="margin-bottom:10px">${(pl.channels || []).map((n) => netBadge(n)).join(" ")}</div>
    <div class="row small"><span>${done} / ${posts.length} publikováno</span></div>
    <div class="progress" style="margin-top:5px"><i style="width:${posts.length ? (done / posts.length) * 100 : 0}%"></i></div></div>`;
}
function viewPlans(v) {
  const plans = scopedPlans();
  v.innerHTML = `<div class="page-head"><h1>Mediaplány</h1><div class="spacer"></div>${S.isAdmin ? `<button class="btn primary" id="newPlan">＋ Nový mediaplán</button>` : ""}</div>
    ${plans.length ? `<div class="grid grid-3">${plans.map(planCard).join("")}</div>` : `<div class="card empty"><div class="big">🗂️</div>Zatím žádné mediaplány.</div>`}`;
  $$("[data-plan]", v).forEach((el) => (el.onclick = () => (location.hash = "#/plans/" + el.dataset.plan)));
  $("#newPlan") && ($("#newPlan").onclick = () => planModal(null));
}
function viewPlanDetail(v, id) {
  if (typeof v === "string") [v, id] = [$("#view"), v];
  const pl = S.plans.find((p) => p.id === id);
  if (!pl) { v.innerHTML = `<div class="empty">Mediaplán nenalezen. <a href="#/plans">Zpět</a></div>`; return; }
  const posts = S.posts.filter((p) => p.media_plan_id === pl.id);
  const c = clientOf(pl.project_id);
  const byNet = (pl.channels?.length ? pl.channels : Object.keys(NETWORKS)).map((n) => [n, posts.filter((p) => p.network === n).length]);
  v.innerHTML = `
  <div class="page-head"><a href="#/plans" class="btn ghost sm">‹ Mediaplány</a><h1>${esc(pl.title)}</h1><div class="spacer"></div>
    ${S.isAdmin ? `<button class="btn" id="editPlan">Upravit</button><button class="btn primary" id="addPost">＋ Příspěvek do plánu</button>` : ""}</div>
  <div class="grid grid-2">
    <div class="card"><h3>Parametry</h3>
      <table class="t"><tbody>
        <tr><td class="muted">Klient / projekt</td><td><b>${esc(c?.name || "")}</b> · ${esc(projectById(pl.project_id)?.name || "")}</td></tr>
        <tr><td class="muted">Období</td><td>${fmtDate(pl.period_start)} – ${fmtDate(pl.period_end)}</td></tr>
        <tr><td class="muted">Kanály</td><td>${(pl.channels || []).map(netBadge).join(" ") || "—"}</td></tr>
        <tr><td class="muted">Rozpočet</td><td>${fmtMoney(pl.budget)}</td></tr>
        <tr><td class="muted">Cílová skupina</td><td>${esc(pl.target_group || "—")}</td></tr>
        <tr><td class="muted">Cíle</td><td>${esc(pl.goals || "—").replace(/\n/g, "<br>")}</td></tr>
        <tr><td class="muted">KPI</td><td>${esc(pl.kpi || "—").replace(/\n/g, "<br>")}</td></tr>
        ${pl.notes ? `<tr><td class="muted">Poznámky</td><td>${esc(pl.notes).replace(/\n/g, "<br>")}</td></tr>` : ""}
      </tbody></table></div>
    <div class="card"><h3>Rozložení obsahu</h3><div class="bars">${byNet.map(([n, k]) => `<div class="bar-row"><span>${NETWORKS[n]?.label}</span><div class="bar"><i style="width:${posts.length ? (k / posts.length) * 100 : 0}%;background:${NETWORKS[n]?.color}"></i></div><b>${k}</b></div>`).join("")}</div>
      <h3 style="margin-top:18px">Stavy</h3><div class="row">${Object.keys(STATUSES).map((s) => [s, posts.filter((p) => p.status === s).length]).filter(([, k]) => k).map(([s, k]) => `${statusBadge(s)}<b style="margin-right:6px">${k}</b>`).join("") || `<span class="muted">—</span>`}</div></div>
  </div>
  <div class="card" style="margin-top:16px"><h3>Harmonogram příspěvků (${posts.length})</h3>${timeline(posts, "Do plánu zatím nejsou přiřazeny žádné příspěvky.")}</div>`;
  bindPostClicks(v);
  $("#editPlan") && ($("#editPlan").onclick = () => planModal(pl));
  $("#addPost") && ($("#addPost").onclick = () => postModal(null, { project_id: pl.project_id, media_plan_id: pl.id, date: pl.period_start && new Date(pl.period_start) > new Date() ? pl.period_start : undefined }));
}
function planModal(pl) {
  const isNew = !pl;
  const projs = S.projects.filter((p) => S.clientId === "all" || p.client_id === S.clientId);
  if (!projs.length) return toast("Nejprve vytvořte projekt.", "err");
  const d = pl || { project_id: S.projectId !== "all" ? S.projectId : projs[0].id, title: "", channels: ["instagram", "facebook"] };
  const m = openModal({
    title: isNew ? "Nový mediaplán" : "Upravit mediaplán",
    body: `<form id="planForm" class="form-grid">
      <label class="field full">Název<input name="title" required value="${esc(d.title)}" placeholder="např. Mediaplán leden 2027"></label>
      <label class="field full">Projekt<select name="project_id">${projs.map((p) => `<option value="${p.id}" ${p.id === d.project_id ? "selected" : ""}>${esc(clientOf(p.id)?.name)} – ${esc(p.name)}</option>`).join("")}</select></label>
      <label class="field">Od<input type="date" name="period_start" value="${d.period_start || ""}"></label>
      <label class="field">Do<input type="date" name="period_end" value="${d.period_end || ""}"></label>
      <div class="field full">Kanály<div class="row">${Object.entries(NETWORKS).map(([k, n]) => `<label class="check"><input type="checkbox" name="channels" value="${k}" ${(d.channels || []).includes(k) ? "checked" : ""}>${n.label}</label>`).join("")}</div></div>
      <label class="field">Rozpočet (Kč)<input type="number" name="budget" min="0" step="100" value="${d.budget ?? ""}"></label>
      <label class="field">Cílová skupina<input name="target_group" value="${esc(d.target_group || "")}"></label>
      <label class="field full">Cíle<textarea name="goals" rows="3">${esc(d.goals || "")}</textarea></label>
      <label class="field full">KPI / měřitelné ukazatele<textarea name="kpi" rows="2">${esc(d.kpi || "")}</textarea></label>
      <label class="field full">Poznámky<textarea name="notes" rows="2">${esc(d.notes || "")}</textarea></label></form>`,
    footer: `${isNew ? "" : `<button class="btn danger" id="delPlan">Smazat</button>`}<div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn primary" form="planForm">Uložit</button>`,
  });
  $("#planForm", m.el).onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const row = { title: fd.get("title"), project_id: fd.get("project_id"), period_start: fd.get("period_start") || null, period_end: fd.get("period_end") || null, channels: fd.getAll("channels"), budget: fd.get("budget") ? Number(fd.get("budget")) : null, target_group: fd.get("target_group"), goals: fd.get("goals"), kpi: fd.get("kpi"), notes: fd.get("notes") };
    const r = await guarded(() => (isNew ? api.insert("media_plans", row) : api.update("media_plans", pl.id, row)), "Mediaplán uložen");
    m.close(); await loadData(); location.hash = "#/plans/" + r.id; route();
  };
  $("#delPlan", m.el) && ($("#delPlan", m.el).onclick = async () => {
    if (!(await confirmDialog(`Smazat mediaplán „${esc(pl.title)}“? Příspěvky zůstanou zachovány.`))) return;
    await guarded(() => api.remove("media_plans", pl.id), "Mediaplán smazán");
    m.close(); location.hash = "#/plans"; refresh();
  });
}

// ---------------------------------------------------------------------
//  Projekty
// ---------------------------------------------------------------------
function viewProjects(v) {
  const projs = S.projects.filter((p) => S.clientId === "all" || p.client_id === S.clientId);
  v.innerHTML = `<div class="page-head"><h1>Projekty a zakázky</h1><div class="spacer"></div>${S.isAdmin ? `<button class="btn primary" id="newProj">＋ Nový projekt</button>` : ""}</div>
  ${projs.length ? `<div class="grid grid-3">${projs.map((p) => {
    const c = S.clients.find((x) => x.id === p.client_id);
    const posts = S.posts.filter((x) => x.project_id === p.id);
    const plans = S.plans.filter((x) => x.project_id === p.id);
    return `<div class="card ${S.isAdmin ? "click" : ""}" data-proj="${p.id}">
      <div class="row"><h3 style="margin:0">${esc(p.name)}</h3><div class="spacer"></div><span class="badge pr-${p.status}">${PROJECT_STATUSES[p.status]}</span></div>
      <div class="small muted"><span class="color-dot" style="background:${c?.color}"></span> ${esc(c?.name || "")}</div>
      ${p.description ? `<p class="small">${esc(p.description)}</p>` : ""}
      <div class="small" style="margin-top:8px">📆 ${fmtDate(p.start_date)} – ${fmtDate(p.end_date)} · 💰 ${fmtMoney(p.budget)}</div>
      <div class="small muted" style="margin-top:4px">${plans.length} mediaplánů · ${posts.length} příspěvků</div>
      <div class="row" style="margin-top:10px"><button class="btn sm" data-open="${p.id}">Zobrazit obsah</button></div></div>`;
  }).join("")}</div>` : `<div class="card empty"><div class="big">🎯</div>Zatím žádné projekty.</div>`}`;
  $$("[data-open]", v).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const p = projectById(b.dataset.open); setScope(p.client_id, p.id); location.hash = "#/calendar"; }));
  if (S.isAdmin) $$("[data-proj]", v).forEach((el) => (el.onclick = () => projectModal(projectById(el.dataset.proj))));
  $("#newProj") && ($("#newProj").onclick = () => projectModal(null));
}
function projectModal(p) {
  if (!S.clients.length) return toast("Nejprve přidejte klienta.", "err");
  const isNew = !p;
  const d = p || { client_id: S.clientId !== "all" ? S.clientId : S.clients[0].id, status: "active", name: "" };
  const m = openModal({
    title: isNew ? "Nový projekt" : "Upravit projekt",
    body: `<form id="projForm" class="form-grid">
      <label class="field full">Název<input name="name" required value="${esc(d.name)}"></label>
      <label class="field">Klient<select name="client_id">${S.clients.map((c) => `<option value="${c.id}" ${c.id === d.client_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label class="field">Stav<select name="status">${options(PROJECT_STATUSES, d.status)}</select></label>
      <label class="field">Začátek<input type="date" name="start_date" value="${d.start_date || ""}"></label>
      <label class="field">Konec<input type="date" name="end_date" value="${d.end_date || ""}"></label>
      <label class="field">Rozpočet (Kč)<input type="number" name="budget" min="0" step="100" value="${d.budget ?? ""}"></label>
      <label class="field full">Popis<textarea name="description" rows="3">${esc(d.description || "")}</textarea></label></form>`,
    footer: `${isNew ? "" : `<button class="btn danger" id="delProj">Smazat</button>`}<div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn primary" form="projForm">Uložit</button>`,
  });
  $("#projForm", m.el).onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const row = { name: fd.get("name"), client_id: fd.get("client_id"), status: fd.get("status"), start_date: fd.get("start_date") || null, end_date: fd.get("end_date") || null, budget: fd.get("budget") ? Number(fd.get("budget")) : null, description: fd.get("description") };
    await guarded(() => (isNew ? api.insert("projects", row) : api.update("projects", p.id, row)), "Projekt uložen");
    m.close(); refresh();
  };
  $("#delProj", m.el) && ($("#delProj", m.el).onclick = async () => {
    if (!(await confirmDialog(`Smazat projekt „${esc(p.name)}“ včetně všech jeho mediaplánů a příspěvků?`))) return;
    await guarded(() => api.remove("projects", p.id), "Projekt smazán");
    if (S.projectId === p.id) setScope(S.clientId, "all");
    m.close(); refresh();
  });
}

// ---------------------------------------------------------------------
//  Klienti (admin)
// ---------------------------------------------------------------------
function viewClients(v) {
  v.innerHTML = `<div class="page-head"><h1>Klienti</h1><div class="spacer"></div><button class="btn primary" id="newClient">＋ Nový klient</button></div>
  <div class="card table-wrap">${S.clients.length ? `<table class="t"><thead><tr><th>Klient</th><th>Kontakt</th><th>E-maily pro notifikace</th><th>Projekty</th><th>Přístupy</th></tr></thead><tbody>
    ${S.clients.map((c) => `<tr class="click" data-client="${c.id}">
      <td><span class="color-dot" style="background:${c.color}"></span> <b>${esc(c.name)}</b><div class="small muted">${esc(c.company || "")}</div></td>
      <td>${esc(c.contact_person || "")}<div class="small muted">${esc(c.phone || "")}</div></td>
      <td class="small">${(c.notification_emails || []).map(esc).join("<br>") || `<span class="muted">—</span>`}</td>
      <td>${S.projects.filter((p) => p.client_id === c.id).length}</td>
      <td>${S.profiles.filter((p) => p.client_id === c.id).length}</td></tr>`).join("")}</tbody></table>`
    : `<div class="empty"><div class="big">👥</div>Zatím žádní klienti.</div>`}</div>`;
  $$("[data-client]", v).forEach((el) => (el.onclick = () => clientModal(S.clients.find((c) => c.id === el.dataset.client))));
  $("#newClient").onclick = () => clientModal(null);
}
function clientModal(c) {
  const isNew = !c;
  const d = c ? { ...c, notification_emails: [...(c.notification_emails || [])] } : { name: "", color: "#6366f1", notification_emails: [], notify_new_post: true, notify_reminder: true, notify_status_change: true };
  const users = isNew ? [] : S.profiles.filter((p) => p.client_id === c.id);
  const m = openModal({
    wide: true, title: isNew ? "Nový klient" : esc(c.name),
    body: `<div class="grid grid-2" style="align-items:start">
      <form id="clientForm" class="form-grid">
        <h3 class="full" style="margin:0">Základní údaje</h3>
        <label class="field full">Název klienta<input name="name" required value="${esc(d.name)}"></label>
        <label class="field">Firma<input name="company" value="${esc(d.company || "")}"></label>
        <label class="field">Kontaktní osoba<input name="contact_person" value="${esc(d.contact_person || "")}"></label>
        <label class="field">Telefon<input name="phone" value="${esc(d.phone || "")}"></label>
        <label class="field">Barva v kalendáři<input type="color" name="color" value="${esc(d.color || "#6366f1")}"></label>
        <label class="field full">Poznámky<textarea name="notes" rows="2">${esc(d.notes || "")}</textarea></label>
        <h3 class="full" style="margin:8px 0 0">🔔 E-mailové notifikace klienta</h3>
        <div class="field full"><span class="hint">Na tyto adresy budou chodit upozornění pro klienta.</span>
          <div class="tags" id="emailTags"></div>
          <div class="row" style="margin-top:6px"><input type="email" id="emailIn" placeholder="email@klienta.cz" style="flex:1"><button type="button" class="btn" id="emailAdd">Přidat</button></div></div>
        <label class="check full"><input type="checkbox" name="notify_new_post" ${d.notify_new_post ? "checked" : ""}> Nový příspěvek ke schválení</label>
        <label class="check full"><input type="checkbox" name="notify_status_change" ${d.notify_status_change ? "checked" : ""}> Změna stavu příspěvku a nové komentáře</label>
        <label class="check full"><input type="checkbox" name="notify_reminder" ${d.notify_reminder ? "checked" : ""}> Připomínka před publikací</label>
      </form>
      <div>
        <h3>🔑 Přístupy do portálu</h3>
        ${isNew ? `<p class="muted">Přihlašovací účty můžete vytvořit po uložení klienta.</p>` : `
          <div id="userList">${users.map((u) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--border)"><div><b>${esc(u.full_name || "")}</b><div class="small muted">${esc(u.email || "")}</div></div><div class="spacer"></div>
            <button class="btn sm" data-pw="${u.id}">Nové heslo</button><button class="btn sm danger" data-deluser="${u.id}">Odebrat</button></div>`).join("") || `<p class="muted small">Klient zatím nemá žádný přístup.</p>`}</div>
          <form id="userForm" class="grid" style="margin-top:14px;gap:10px">
            <b class="small">Vytvořit přístup</b>
            <input name="full_name" placeholder="Jméno a příjmení" required>
            <input type="email" name="email" placeholder="Přihlašovací e-mail" required>
            <input type="text" name="password" placeholder="Heslo (min. 8 znaků)" minlength="8" required autocomplete="off">
            <label class="check small"><input type="checkbox" name="addNotify" checked> Přidat e-mail i do notifikací</label>
            <button class="btn">＋ Vytvořit účet</button>
            <span class="small muted">Přihlašovací údaje předejte klientovi. Heslo si může sám změnit po přihlášení.</span>
          </form>`}
      </div></div>`,
    footer: `${isNew ? "" : `<button class="btn danger" id="delClient">Smazat klienta</button>`}<div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn primary" form="clientForm">Uložit</button>`,
  });
  const drawTags = () => {
    $("#emailTags", m.el).innerHTML = d.notification_emails.map((e, i) => `<span class="tag">${esc(e)}<button type="button" data-rmmail="${i}" aria-label="Odebrat">×</button></span>`).join("") || `<span class="muted small">Žádný e-mail – klient nebude dostávat notifikace.</span>`;
    $$("[data-rmmail]", m.el).forEach((b) => (b.onclick = () => { d.notification_emails.splice(+b.dataset.rmmail, 1); drawTags(); }));
  };
  const addMail = () => {
    const inp = $("#emailIn", m.el), v = inp.value.trim().toLowerCase();
    if (!v) return;
    if (!inp.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return toast("Neplatná e-mailová adresa (pozor na diakritiku).", "err");
    if (!d.notification_emails.includes(v)) d.notification_emails.push(v);
    inp.value = ""; drawTags();
  };
  $("#emailAdd", m.el).onclick = addMail;
  $("#emailIn", m.el).onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); addMail(); } };
  drawTags();

  $("#clientForm", m.el).onsubmit = async (e) => {
    e.preventDefault();
    if ($("#emailIn", m.el).value.trim()) addMail();
    const fd = new FormData(e.target);
    const row = { name: fd.get("name"), company: fd.get("company"), contact_person: fd.get("contact_person"), phone: fd.get("phone"), color: fd.get("color"), notes: fd.get("notes"), notification_emails: d.notification_emails, notify_new_post: !!fd.get("notify_new_post"), notify_status_change: !!fd.get("notify_status_change"), notify_reminder: !!fd.get("notify_reminder") };
    const r = await guarded(() => (isNew ? api.insert("clients", row) : api.update("clients", c.id, row)), "Klient uložen");
    m.close(); await refresh();
    if (isNew) clientModal(S.clients.find((x) => x.id === r.id));
  };
  if (!isNew) {
    $("#delClient", m.el).onclick = async () => {
      if (!(await confirmDialog(`Smazat klienta „${esc(c.name)}“ včetně všech projektů, mediaplánů a příspěvků? Tuto akci nelze vrátit.`))) return;
      await guarded(() => api.remove("clients", c.id), "Klient smazán");
      if (S.clientId === c.id) setScope("all", "all");
      m.close(); refresh();
    };
    $("#userForm", m.el).onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const email = fd.get("email").trim().toLowerCase();
      await guarded(() => api.adminUsers("create", { email, password: fd.get("password"), full_name: fd.get("full_name"), client_id: c.id }), "Účet vytvořen");
      if (fd.get("addNotify") && !c.notification_emails.includes(email)) await api.update("clients", c.id, { notification_emails: [...c.notification_emails, email] });
      m.close(); await refresh(); clientModal(S.clients.find((x) => x.id === c.id));
    };
    $$("[data-pw]", m.el).forEach((b) => (b.onclick = async () => {
      const pw = Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6).toUpperCase() + "!";
      await guarded(() => api.adminUsers("set_password", { user_id: b.dataset.pw, password: pw }));
      openModal({ title: "Nové heslo", body: `<p>Nové heslo pro uživatele bylo nastaveno. Předejte ho klientovi:</p><p style="font-size:20px;font-family:monospace;background:#f3f4fa;padding:10px;border-radius:8px;text-align:center">${esc(pw)}</p>`, footer: `<div class="spacer"></div><button class="btn primary" data-close>Hotovo</button>` });
    }));
    $$("[data-deluser]", m.el).forEach((b) => (b.onclick = async () => {
      if (!(await confirmDialog("Odebrat tomuto uživateli přístup do portálu?", "Odebrat"))) return;
      await guarded(() => api.adminUsers("delete", { user_id: b.dataset.deluser }), "Přístup odebrán");
      m.close(); await refresh(); clientModal(S.clients.find((x) => x.id === c.id));
    }));
  }
}

// ---------------------------------------------------------------------
//  Nastavení
// ---------------------------------------------------------------------
async function viewSettings(v) {
  if (!S.isAdmin) {
    const c = S.clients.find((x) => x.id === S.profile.client_id);
    v.innerHTML = `<div class="page-head"><h1>Nastavení</h1></div><div class="grid grid-2">
      <div class="card"><h3>Můj účet</h3><p><b>${esc(S.profile.full_name || "")}</b><br><span class="muted">${esc(S.profile.email || "")}</span></p><button class="btn" id="pw">Změnit heslo</button></div>
      <div class="card"><h3>🔔 Notifikace</h3><p class="small muted">Upozornění chodí na tyto adresy. Pro změnu kontaktujte svou správkyni sociálních sítí.</p>
        <div class="tags">${(c?.notification_emails || []).map((e) => `<span class="tag">${esc(e)}</span>`).join("") || "—"}</div>
        <ul class="small" style="margin-top:12px;padding-left:18px">
          <li>Nový příspěvek ke schválení: <b>${c?.notify_new_post ? "zapnuto" : "vypnuto"}</b></li>
          <li>Změna stavu a komentáře: <b>${c?.notify_status_change ? "zapnuto" : "vypnuto"}</b></li>
          <li>Připomínka před publikací: <b>${c?.notify_reminder ? "zapnuto" : "vypnuto"}</b></li></ul></div></div>`;
    $("#pw").onclick = () => passwordModal();
    return;
  }
  const [st, log] = await Promise.all([api.getSettings(), api.notificationLog().catch(() => [])]);
  v.innerHTML = `<div class="page-head"><h1>Nastavení</h1></div>
  <div class="grid grid-2" style="align-items:start">
    <form class="card form-grid" id="setForm">
      <h3 class="full">🔔 Notifikace administrátora</h3>
      <label class="field full">Váš e-mail pro notifikace<span class="hint">Sem chodí schválení a komentáře od klientů a připomínky publikací.</span><input type="email" name="admin_notification_email" value="${esc(st.admin_notification_email || "")}" placeholder="vas.email@gmail.com"></label>
      <label class="field">Jméno odesílatele<input name="sender_name" value="${esc(st.sender_name || "")}"></label>
      <label class="field">Připomínka před publikací (hodin)<input type="number" min="1" max="168" name="reminder_hours" value="${esc(st.reminder_hours || "24")}"></label>
      <div class="full"><button class="btn primary">Uložit nastavení</button></div>
    </form>
    <div class="card"><h3>Můj účet</h3><p><b>${esc(S.profile.full_name || "")}</b><br><span class="muted">${esc(S.profile.email || "")}</span></p><button class="btn" id="pw">Změnit heslo</button></div>
  </div>
  <div class="card" style="margin-top:16px"><h3>Historie odeslaných e-mailů</h3>
    ${log.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Čas</th><th>Typ</th><th>Příjemci</th><th>Výsledek</th></tr></thead><tbody>
    ${log.map((l) => `<tr><td class="small">${fmtDT(l.created_at)}</td><td>${esc({ new: "Ke schválení", status: "Změna stavu", "client-status": "Reakce klienta", comment: "Komentář", reminder: "Připomínka" }[l.kind] || l.kind)}</td><td class="small">${(l.recipients || []).map(esc).join(", ")}</td><td>${l.ok ? `<span class="badge st-approved">Odesláno</span>` : `<span class="badge st-rejected">Chyba</span>`} <span class="small muted">${esc(l.error || "")}</span></td></tr>`).join("")}
    </tbody></table></div>` : `<div class="empty">Zatím nebyly odeslány žádné e-maily.</div>`}</div>`;
  $("#pw").onclick = () => passwordModal();
  $("#setForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await guarded(async () => { for (const k of ["admin_notification_email", "sender_name", "reminder_hours"]) await api.setSetting(k, String(fd.get(k)).trim()); }, "Nastavení uloženo");
  };
}

// ---------------------------------------------------------------------
//  Start
// ---------------------------------------------------------------------
async function boot() {
  let sess;
  try { sess = await api.session(); }
  catch (e) { toast("Nepodařilo se připojit k databázi: " + e.message, "err"); }
  if (!sess) return renderLogin();
  if (!sess.profile) {
    $("#root").innerHTML = `<div class="login-wrap"><div class="login-card"><h2>Účet nemá profil</h2><p>Váš účet zatím není v portálu nastaven. Kontaktujte administrátora.</p><button class="btn" id="out">Odhlásit</button></div></div>`;
    $("#out").onclick = async () => { await api.signOut(); boot(); };
    return;
  }
  S.profile = sess.profile;
  S.isAdmin = sess.profile.role === "admin";
  try { await loadData(); } catch (e) { return toast("Chyba při načítání dat: " + e.message, "err"); }
  renderShell();
  route();
}
window.addEventListener("hashchange", route);
api.onAuth((ev) => { if (ev === "PASSWORD_RECOVERY") setTimeout(() => passwordModal("Nastavte si nové heslo"), 500); });
boot();
