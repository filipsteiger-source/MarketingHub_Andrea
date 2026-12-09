// =====================================================================
//  Marketingový portál – aplikace
// =====================================================================
import { api, isDemo } from "./api.js";
import { MAX_UPLOAD_MB } from "./config.js";
import { downloadWorkReport } from "./vykaz-export.js";
import { donut, ring, columns, hbars, stackBar, sparkline, legend, initTooltips } from "./charts.js";
import { t, LANG, LOCALE, setLang, applyTheme, getTheme, setTheme, startAutoTranslate } from "./i18n.js";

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
  other: { label: t("Jiná"), color: "#8b8fa8", limit: 10000 },
};
const FORMATS = { post: t("Příspěvek"), carousel: t("Karusel"), story: "Story", reel: "Reel", video: "Video", event: t("Událost"), ad: t("Reklama"), other: t("Jiné") };
const STATUSES = { idea: t("Nápad"), draft: t("Rozpracováno"), review: t("Ke schválení"), approved: t("Schváleno"), scheduled: t("Naplánováno"), published: t("Publikováno"), rejected: t("Vráceno k úpravě") };
const PROJECT_STATUSES = { planned: t("Plánovaný"), active: t("Aktivní"), paused: t("Pozastavený"), done: t("Dokončený") };
const DOW = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"]; // překládá automatický překlad stránky

// ---------------------------------------------------------------------
//  Pomocníci
// ---------------------------------------------------------------------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(LOCALE, { day: "numeric", month: "numeric", year: "numeric" }) : "—");
const fmtDT = (d) => (d ? new Date(d).toLocaleString(LOCALE, { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : t("Nenaplánováno"));
const fmtTime = (d) => new Date(d).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
const fmtMoney = (n) => (n || n === 0 ? Number(n).toLocaleString(LOCALE) + " Kč" : "—");
const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " kB");
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const toLocalInput = (iso) => { if (!iso) return ""; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
const startOfWeek = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const statusBadge = (s) => `<span class="badge st-${s}">${STATUSES[s] || s}</span>`;
const netBadge = (n) => `<span class="net"><i style="background:${NETWORKS[n]?.color || "#999"}"></i>${NETWORKS[n]?.label || n}</span>`;
// Příspěvek může jít na více sítí najednou (posts.networks); starší data mají jen posts.network
const netsOf = (p) => (Array.isArray(p?.networks) && p.networks.length ? p.networks : p?.network ? [p.network] : []);
const hasNet = (p, n) => netsOf(p).includes(n);
const netBadges = (p) => `<span class="nets">${netsOf(p).map(netBadge).join("")}</span>`;
const netLabels = (p) => netsOf(p).map((n) => NETWORKS[n]?.label || n).join(" + ");
const sortNets = (list) => Object.keys(NETWORKS).filter((k) => list.includes(k));
const options = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(typeof v === "object" ? v.label : v)}</option>`).join("");
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
  posts: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M15.5 13h-7M15.5 17h-7"/>',
  plans: '<path d="m12 2.5 9.5 4.75L12 12 2.5 7.25z"/><path d="m2.5 16.75 9.5 4.75 9.5-4.75M2.5 12 12 16.75 21.5 12"/>',
  projects: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/>',
  clients: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  key: '<circle cx="7.5" cy="15.5" r="5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  work: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  grip: '<circle cx="9" cy="5.5" r="1.3"/><circle cx="15" cy="5.5" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18.5" r="1.3"/><circle cx="15" cy="18.5" r="1.3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19M6.6 6.6A18.4 18.4 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6M14.12 14.12a3 3 0 1 1-4.24-4.24M2 2l20 20"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
};
const brand = () => `<div class="logo"><span class="name">AS</span><span class="sub">Marketingový portál</span></div>`;
const icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const mobileMQ = matchMedia("(max-width: 860px)");
const isMobile = () => mobileMQ.matches;
// Logo / profilová fotka klienta, jinak iniciály v barvě klienta
const clientAv = (c, cls = "") => c?.logo_path
  ? `<img class="cav ${cls}" data-media="${esc(c.logo_path)}" alt="">`
  : `<span class="cav ${cls}" style="background:${c?.color || "#8b8fa8"}" aria-hidden="true">${esc(initials(c?.name))}</span>`;
const initials = (s) => (String(s || "?").split(/\s+/).map((w) => w.match(/[\p{L}\d]/u)?.[0]).filter(Boolean).slice(0, 2).join("") || "?").toUpperCase();

function toast(msg, type = "") {
  const el = document.createElement("div");
  el.className = "toast " + type;
  el.textContent = msg;
  $("#toasts").append(el);
  setTimeout(() => el.remove(), type === "err" ? 6000 : 3200);
}
async function guarded(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg, "ok"); return r; }
  catch (e) { console.error(e); toast(t(e.message || String(e)), "err"); throw e; }
}

function openModal({ title, body, footer = "", wide = false, onClose }) {
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
    <div class="modal-h"><h2>${title}</h2><div class="spacer"></div><button class="btn ghost icon" data-close aria-label="Zavřít">${icon("x")}</button></div>
    <div class="modal-b">${body}</div>${footer ? `<div class="modal-f">${footer}</div>` : ""}</div>`;
  const close = () => {
    bg.remove(); document.removeEventListener("keydown", onKey);
    if (!$(".modal-bg")) document.body.classList.remove("modal-open");
    onClose?.();
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  bg.addEventListener("mousedown", (e) => { if (e.target === bg) close(); });
  $$("[data-close]", bg).forEach((b) => b.addEventListener("click", close));
  document.body.append(bg);
  document.body.classList.add("modal-open");
  if (!isMobile()) setTimeout(() => $("input:not([type=checkbox]),textarea,select", $(".modal-b", bg))?.focus(), 30);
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

// Logo klienta: obrázek zmenšený na čtverec 400 × 400 px.
// Fotky (JPG) se oříznou na střed, loga (PNG, SVG…) se celá vejdou na bílý podklad.
async function squareImage(file, size = 400) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const w = img.naturalWidth || size, h = img.naturalHeight || size;
    const photo = /jpe?g/i.test(file.type);
    const cv = document.createElement("canvas"); cv.width = cv.height = size;
    const x = cv.getContext("2d");
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, size, size);
    const sc = photo ? Math.max(size / w, size / h) : Math.min((size * 0.9) / w, (size * 0.9) / h);
    x.imageSmoothingQuality = "high";
    x.drawImage(img, (size - w * sc) / 2, (size - h * sc) / 2, w * sc, h * sc);
    return await new Promise((res) => cv.toBlob(res, photo ? "image/jpeg" : "image/png", 0.88));
  } finally { URL.revokeObjectURL(url); }
}
// Logo „z iniciál“: iniciály klienta písmem portálu na barvě klienta
async function initialsImage(name, color, size = 400) {
  await document.fonts?.load?.(`italic 600 180px "Cormorant Garamond"`).catch(() => {});
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const x = cv.getContext("2d");
  x.fillStyle = color || "#3a3633"; x.fillRect(0, 0, size, size);
  x.fillStyle = "#ffffff"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `italic 600 ${size * 0.44}px "Cormorant Garamond", Georgia, serif`;
  x.fillText(initials(name), size / 2, size * 0.53);
  return new Promise((res) => cv.toBlob(res, "image/png"));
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
  work: [], wp: null,
  cal: new Date(), calMode: "month", filters: { status: "", network: "", q: "", when: "upcoming" },
};
const clientOf = (projectId) => S.clients.find((c) => c.id === S.projects.find((p) => p.id === projectId)?.client_id);
const projectById = (id) => S.projects.find((p) => p.id === id);
const scopedProjects = () => S.projects.filter((p) => (S.clientId === "all" || p.client_id === S.clientId) && (S.projectId === "all" || p.id === S.projectId));
const scopedPosts = () => { const ids = new Set(scopedProjects().map((p) => p.id)); return S.posts.filter((p) => ids.has(p.project_id)); };
// Výkazy práce vidí administrátorka vždy, klient jen když mu to povolí
const canSeeWork = () => S.isAdmin || !!S.clients.find((c) => c.id === S.profile?.client_id)?.show_work_reports;
const scopedPlans = () => { const ids = new Set(scopedProjects().map((p) => p.id)); return S.plans.filter((p) => ids.has(p.project_id)); };

async function loadData() {
  const [clients, projects, plans, posts] = await Promise.all([
    api.list("clients", { order: ["name"] }),
    api.list("projects", { order: ["start_date"] }),
    api.list("media_plans", { order: ["period_start"] }),
    api.list("posts", { order: ["scheduled_at"] }),
  ]);
  Object.assign(S, { clients, projects, plans, posts });
  if (S.isAdmin) [S.profiles] = await Promise.all([api.list("profiles", { order: ["full_name"] }), loadDashLayout()]);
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
    <div class="row" style="margin-bottom:26px">${brand()}<div class="spacer"></div><div class="seg">${langButtons(true)}</div></div>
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
  bindAppearance($("#root"));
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
  ["dashboard", "Přehled"],
  ["calendar", "Kalendář"],
  ["posts", "Příspěvky"],
  ["plans", "Mediaplány"],
  ["projects", "Projekty"],
  ["work", "Výkazy"],
  ["clients", "Klienti", true],
  ["settings", "Nastavení"],
];
const TABS = ["dashboard", "calendar", "posts", "plans"];

function renderShell() {
  const p = S.profile;
  const navItems = NAV.filter((n) => (!n[2] || S.isAdmin) && (n[0] !== "work" || canSeeWork()));
  $("#root").innerHTML = `
  <div class="app">
    <aside class="sidebar" id="sidebar">
      ${brand()}
      <nav class="nav">${navItems.map(([id, label]) => `<a href="#/${id}" data-nav="${id}">${icon(id)}${label}</a>`).join("")}</nav>
      <div class="foot">
        <div class="avatar">${esc(initials(p.full_name || p.email))}</div>
        <div class="who"><b>${esc(p.full_name || p.email)}</b>${S.isAdmin ? "Administrátorka" : "Klient"}</div>
        <button class="btn ghost icon sm" id="btnPw" title="Změnit heslo" aria-label="Změnit heslo">${icon("key", "sm")}</button>
        <button class="btn ghost icon sm" id="btnLogout" title="Odhlásit" aria-label="Odhlásit">${icon("logout", "sm")}</button>
      </div>
    </aside>
    <div class="backdrop" id="backdrop"></div>
    <div class="main">
      ${isDemo ? `<div class="demo-banner">DEMO režim – data jsou uložena jen v tomto prohlížeči a e-maily se neodesílají. <a href="#" id="resetDemo">Obnovit ukázková data</a></div>` : ""}
      <header class="topbar">
        <div class="logo mono mlogo"><span class="name">AS</span></div>
        <div class="switcher" id="switcher"></div>
        <div class="spacer"></div>
        ${S.isAdmin ? `<button class="btn primary" id="quickPost">${icon("plus", "sm")} Nový příspěvek</button>` : ""}
      </header>
      <main class="content" id="view"></main>
    </div>
    <nav class="tabbar" aria-label="Hlavní menu">
      ${TABS.map((id) => `<a href="#/${id}" data-nav="${id}">${icon(id)}<span>${NAV.find((n) => n[0] === id)[1]}</span></a>`).join("")}
      <button id="menuBtn" aria-label="Další volby">${icon("more")}<span>Více</span></button>
    </nav>
    ${S.isAdmin ? `<button class="fab" id="fab" aria-label="Nový příspěvek">${icon("plus")}</button>` : ""}
  </div>`;
  const setMenu = (open) => { $("#sidebar").classList.toggle("open", open); $("#backdrop").classList.toggle("open", open); };
  $("#btnLogout").onclick = async () => { await api.signOut(); location.hash = ""; boot(); };
  $("#btnPw").onclick = () => { setMenu(false); passwordModal(); };
  $("#menuBtn").onclick = () => setMenu(!$("#sidebar").classList.contains("open"));
  $("#backdrop").onclick = () => setMenu(false);
  $("#quickPost") && ($("#quickPost").onclick = () => postModal(null));
  $("#fab") && ($("#fab").onclick = () => postModal(null, S.calSel && location.hash.startsWith("#/calendar") ? { date: S.calSel } : {}));
  $("#resetDemo") && ($("#resetDemo").onclick = (e) => { e.preventDefault(); api.resetDemo(); location.reload(); });
  renderSwitcher();
}

function renderSwitcher() {
  const el = $("#switcher");
  const client = S.clients.find((c) => c.id === S.clientId);
  const projs = S.projects.filter((p) => S.clientId === "all" || p.client_id === S.clientId);
  el.innerHTML = `
    ${client ? clientAv(client, "sm") : `<span class="dot" style="background:#c7c9da"></span>`}
    ${S.isAdmin
      ? `<select class="inline" id="swClient" aria-label="Klient"><option value="all">Všichni klienti</option>${S.clients.map((c) => `<option value="${c.id}" ${c.id === S.clientId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`
      : `<b>${esc(client?.name || "")}</b>`}
    <select class="inline" id="swProject" aria-label="Projekt"><option value="all">Všechny projekty</option>${projs.map((p) => `<option value="${p.id}" ${p.id === S.projectId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>`;
  $("#swClient") && ($("#swClient").onchange = (e) => setScope(e.target.value, "all"));
  $("#swProject").onchange = (e) => setScope(S.clientId, e.target.value);
  hydrateMedia(el);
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
  $("#backdrop")?.classList.remove("open");
  if (view !== "calendar") S.calSel = null;
  const v = $("#view");
  if (!v) return;
  if (S.lastHash !== location.hash) { S.lastHash = location.hash; window.scrollTo(0, 0); }
  const views = { dashboard: viewDashboard, calendar: viewCalendar, posts: viewPosts, plans: arg ? () => viewPlanDetail(arg) : viewPlans, projects: viewProjects, work: viewWork, clients: viewClients, settings: viewSettings };
  if (view === "clients" && !S.isAdmin) return (location.hash = "#/dashboard");
  if (view === "work" && !canSeeWork()) return (location.hash = "#/dashboard");
  await (views[view] || viewDashboard)(v);
  hydrateMedia(v);
}
// Při přechodu mezi mobilem a počítačem překreslit (kalendář má jiné rozvržení)
mobileMQ.addEventListener?.("change", () => { if ($("#view") && location.hash.startsWith("#/calendar")) route(); });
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
      <div class="tl-date">${d ? `<b>${d.getDate()}. ${d.getMonth() + 1}.</b>${d.toLocaleDateString(LOCALE, { weekday: "short" })} ${fmtTime(d)}` : "<b>—</b>bez data"}</div>
      <div><div class="tl-title">${esc(p.title)}</div>
        <div class="row small" style="gap:8px;margin-top:3px">${netBadges(p)} <span class="muted">${FORMATS[p.format] || ""}</span> ${statusBadge(p.status)}
        ${S.isAdmin && S.clientId === "all" ? `<span class="muted cl-inline">${clientAv(c, "xs")} ${esc(c?.name)}</span>` : ""}</div></div>
    </div>`;
  }).join("")}</div>`;
}
function bindPostClicks(root) { $$("[data-post]", root).forEach((el) => (el.onclick = (e) => { e.stopPropagation(); postModal(S.posts.find((p) => p.id === el.dataset.post)); })); }

// Barvy entit pro grafy (stejné odstíny jako štítky stavů)
const STATUS_COLORS = { idea: "#a1a1aa", draft: "#6366f1", review: "#f59e0b", approved: "#22c55e", scheduled: "#0ea5e9", published: "#8b5cf6", rejected: "#ef4444" };
const isDark = () => document.documentElement.dataset.theme === "dark";
const netColor = (n) => (isDark() && (n === "tiktok" || n === "x") ? (n === "tiktok" ? "#d4d4d8" : "#a1a1aa") : NETWORKS[n]?.color || "#8b8fa8");
const clientColor = (c) => c?.color || "#8b8fa8";

// ---------- Dlaždice přehledu ----------
// size: s = malá (1/4 šířky), m = střední (1/2), l = celá šířka
const WIDGETS = {
  kpi_week:      { title: "Příspěvků tento týden", size: "s", icon: "calendar" },
  kpi_review:    { title: "Ke schválení", size: "s", icon: "clock" },
  kpi_published: { title: "Publikováno tento měsíc", size: "s", icon: "check" },
  kpi_hours:     { title: "Hodin tento měsíc", size: "s", icon: "work", work: true },
  kpi_projects:  { title: "Aktivních projektů", size: "s", icon: "projects" },
  kpi_total:     { title: "Vykázáno celkem", size: "s", icon: "work", work: true },
  upcoming:      { title: "Nadcházející příspěvky", size: "m", icon: "calendar" },
  status:        { title: "Stav příspěvků", size: "m", icon: "posts" },
  work_months:   { title: "Odpracované hodiny po měsících", size: "m", icon: "work", work: true },
  month_plan:    { title: "Plnění měsíce", size: "m", icon: "check" },
  week_strip:    { title: "Tento týden", size: "l", icon: "calendar" },
  networks:      { title: "Sítě – tento měsíc", size: "m", icon: "plans" },
  work_clients:  { title: "Práce podle klientů – tento měsíc", size: "m", icon: "clients", work: true, admin: true, all: true },
  posts_trend:   { title: "Příspěvky po měsících", size: "m", icon: "posts" },
  work_weeks:    { title: "Odpracované hodiny po týdnech", size: "m", icon: "work", work: true },
  review_list:   { title: "Čeká na schválení", size: "m", icon: "clock" },
  clients:       { title: "Klienti", size: "l", icon: "clients", admin: true, all: true },
};
const DEFAULT_LAYOUT = ["kpi_week", "kpi_review", "kpi_published", "kpi_hours", "upcoming", "status", "work_months", "month_plan", "week_strip", "networks", "work_clients", "posts_trend", "work_weeks", "review_list", "kpi_projects", "kpi_total", "clients"]
  .map((id) => ({ id, size: WIDGETS[id].size, hidden: ["kpi_projects", "kpi_total", "review_list"].includes(id) }));
// Klienti vidí pevné rozložení
const CLIENT_LAYOUT = ["kpi_week", "kpi_review", "kpi_published", "kpi_projects", "upcoming", "status", "month_plan", "networks", "week_strip", "work_months", "kpi_hours", "posts_trend"].map((id) => ({ id, size: WIDGETS[id].size }));
const LAYOUT_KEY = "dashboard_layout";

// Uložené rozložení doplní o nové dlaždice a vyřadí neznámé
function normalizeLayout(raw) {
  let list = [];
  try { list = Array.isArray(raw) ? raw : JSON.parse(raw || "[]"); } catch { list = []; }
  const seen = new Set();
  const out = list.filter((w) => w && WIDGETS[w.id] && !seen.has(w.id) && seen.add(w.id))
    .map((w) => ({ id: w.id, size: ["s", "m", "l"].includes(w.size) ? w.size : WIDGETS[w.id].size, hidden: !!w.hidden }));
  if (!out.length) return DEFAULT_LAYOUT.map((w) => ({ ...w }));
  for (const d of DEFAULT_LAYOUT) if (!seen.has(d.id)) out.push({ ...d });
  return out;
}
function adminLayout() {
  if (!S.dashLayout) S.dashLayout = normalizeLayout(localStorage.getItem("mp-dash-layout"));
  return S.dashLayout;
}
async function loadDashLayout() {
  try { const st = await api.getSettings(); if (st[LAYOUT_KEY]) { S.dashLayout = normalizeLayout(st[LAYOUT_KEY]); localStorage.setItem("mp-dash-layout", st[LAYOUT_KEY]); } } catch { /* zůstane uložené v prohlížeči */ }
}
async function saveDashLayout() {
  const json = JSON.stringify(S.dashLayout);
  localStorage.setItem("mp-dash-layout", json);
  await api.setSetting(LAYOUT_KEY, json);
}
const widgetAvailable = (id) => {
  const w = WIDGETS[id];
  return (!w.work || canSeeWork()) && (!w.admin || S.isAdmin) && (!w.all || S.clientId === "all");
};

// Data pro dlaždice – spočítá se jednou při vykreslení
function dashCtx() {
  const posts = scopedPosts();
  const now = new Date();
  const wk0 = startOfWeek(now), wk1 = addDays(wk0, 7);
  const m0 = new Date(now.getFullYear(), now.getMonth(), 1), m1 = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const inRange = (p, a, b) => p.scheduled_at && new Date(p.scheduled_at) >= a && new Date(p.scheduled_at) < b;
  const monthPosts = posts.filter((p) => inRange(p, m0, m1));
  const weeks = [];
  for (let i = 7; i >= 0; i--) { const a = addDays(wk0, -7 * i); weeks.push(posts.filter((p) => inRange(p, a, addDays(a, 7))).length); }
  return {
    now, posts, wk0, m0, m1, inRange, monthPosts, weeks,
    thisWeek: posts.filter((p) => inRange(p, wk0, wk1)),
    review: posts.filter((p) => p.status === "review"),
    publishedMonth: monthPosts.filter((p) => p.status === "published"),
    upcoming: posts.filter((p) => p.scheduled_at && new Date(p.scheduled_at) >= now && p.status !== "published").slice(0, 8),
  };
}

// Souhrny práce (S.work musí být načtené)
function workCtx() {
  const projIds = new Set(scopedProjects().map((p) => p.id));
  const list = S.work.filter((e) => projIds.has(e.project_id));
  const now = new Date();
  const inR = (a, b) => list.filter((e) => e.work_date >= a && e.work_date <= b);
  const months = [], weeks = [];
  for (let i = 5; i >= 0; i--) {
    const a = new Date(now.getFullYear(), now.getMonth() - i, 1), b = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
    months.push({ label: a.toLocaleDateString(LOCALE, { month: "short" }), long: a.toLocaleDateString(LOCALE, { month: "long", year: "numeric" }), from: dayKey(a), to: dayKey(b), list: inR(dayKey(a), dayKey(b)) });
  }
  const w0 = startOfWeek(now);
  for (let i = 7; i >= 0; i--) {
    const a = addDays(w0, -7 * i), b = addDays(a, 6);
    weeks.push({ label: `${a.getDate()}.${a.getMonth() + 1}.`, long: `${a.getDate()}. ${a.getMonth() + 1}. – ${b.getDate()}. ${b.getMonth() + 1}.`, from: dayKey(a), to: dayKey(b), list: inR(dayKey(a), dayKey(b)) });
  }
  for (const r of [...months, ...weeks]) Object.assign(r, sumWork(r.list));
  return { list, months, weeks, total: sumWork(list) };
}

const kpi = (ico, cls, num, label, extra = "") => `<div class="kpi"><div class="kpi-top"><span class="ico ${cls}">${icon(ico, "sm")}</span>${extra}</div><span class="num">${num}</span><span class="lbl">${label}</span></div>`;
const workBlank = () => `<div class="skel"></div>`;

// Obsah jednotlivých dlaždic
const W = {
  kpi_week: (c) => kpi("calendar", "", c.thisWeek.length, t("Příspěvků tento týden"), `<span data-tip="${esc(t("Příspěvky za posledních 8 týdnů") + "\n" + c.weeks.join(" · "))}">${sparkline(c.weeks)}</span>`),
  kpi_review: (c) => {
    const oldest = c.review.reduce((a, p) => Math.min(a, new Date(p.updated_at || p.created_at || c.now).getTime()), c.now.getTime());
    const days = Math.floor((c.now - oldest) / 864e5);
    return kpi("clock", "amber", c.review.length, t("Ke schválení"), c.review.length && days > 0 ? `<span class="kpi-note">${t("nejstarší {n} d", { n: days })}</span>` : "");
  },
  kpi_published: (c) => {
    const pct = c.monthPosts.length ? c.publishedMonth.length / c.monthPosts.length : 0;
    return kpi("check", "green", c.publishedMonth.length, t("Publikováno tento měsíc"), ring(pct, { size: 46, stroke: 11, label: Math.round(pct * 100) + " %", color: STATUS_COLORS.published, tip: t("Publikováno {a} z {b} příspěvků tohoto měsíce", { a: c.publishedMonth.length, b: c.monthPosts.length }) }));
  },
  kpi_projects: () => { const all = scopedProjects(); return kpi("projects", "blue", all.filter((p) => p.status === "active").length, t("Aktivních projektů"), `<span class="kpi-note">${t("z {n} celkem", { n: all.length })}</span>`); },
  kpi_hours: (c, wc) => {
    if (!wc) return workBlank();
    const m = wc.months[5], prev = wc.months[4];
    const diff = m.hours - prev.hours;
    const delta = prev.hours ? `<span class="kpi-delta ${diff >= 0 ? "up" : "down"}" data-tip="${esc(t("Minulý měsíc") + "\n" + fmtHours(prev.hours))}">${diff >= 0 ? "▲" : "▼"} ${fmtHours(Math.abs(diff))}</span>` : "";
    return kpi("work", "", fmtHours(m.hours), `${t("Hodin tento měsíc")}${S.isAdmin || m.amount ? ` · ${fmtMoney(Math.round(m.amount))}` : ""}`, delta);
  },
  kpi_total: (c, wc) => wc ? kpi("work", "", fmtHours(wc.total.hours), `${t("Vykázáno celkem")} · ${fmtMoney(Math.round(wc.total.amount))}`) : workBlank(),
  upcoming: (c) => timeline(c.upcoming, "Žádné naplánované příspěvky"),
  review_list: (c) => timeline(c.review, "Nic nečeká na schválení"),
  status: (c) => {
    const rows = Object.keys(STATUSES).map((s) => ({ s, label: STATUSES[s], value: c.posts.filter((p) => p.status === s).length, color: STATUS_COLORS[s] })).filter((r) => r.value);
    if (!rows.length) return `<div class="empty">Zatím žádné příspěvky</div>`;
    return `<div class="viz-split">${donut(rows.map((r) => ({ ...r, tip: `${r.label}\n${r.value} · ${Math.round((r.value / c.posts.length) * 100)} %` })), { center: c.posts.length, sub: t("příspěvků") })}
      ${legend(rows.map((r) => ({ label: r.label, value: r.value, color: r.color, attrs: `data-status="${r.s}"` })))}</div>`;
  },
  month_plan: (c) => {
    const total = c.monthPosts.length;
    if (!total) return `<div class="empty">Tento měsíc zatím nic</div>`;
    const done = c.publishedMonth.length;
    const ready = c.monthPosts.filter((p) => ["approved", "scheduled"].includes(p.status)).length;
    const parts = Object.keys(STATUSES).map((s) => ({ label: STATUSES[s], value: c.monthPosts.filter((p) => p.status === s).length, color: STATUS_COLORS[s] }));
    const daysIn = new Date(c.now.getFullYear(), c.now.getMonth() + 1, 0).getDate();
    return `<div class="viz-split">${ring(done / total, { size: 112, stroke: 10, label: Math.round((done / total) * 100) + " %", sub: t("publikováno"), color: STATUS_COLORS.published })}
      <div class="mp-side">
        <div class="mp-nums"><div><b>${total}</b><span>${t("naplánováno")}</span></div><div><b>${ready}</b><span>${t("připraveno")}</span></div><div><b>${done}</b><span>${t("publikováno")}</span></div></div>
        ${stackBar(parts)}
        <div class="mp-time"><span>${t("Uplynulo {a} z {b} dní měsíce", { a: c.now.getDate(), b: daysIn })}</span><div class="track"><i style="width:${(c.now.getDate() / daysIn) * 100}%"></i></div></div>
      </div></div>`;
  },
  networks: (c) => {
    const rows = Object.keys(NETWORKS).map((n) => ({ label: NETWORKS[n].label, value: c.monthPosts.filter((p) => hasNet(p, n)).length, color: netColor(n) })).filter((r) => r.value).sort((a, b) => b.value - a.value);
    return rows.length ? hbars(rows) : `<div class="empty">Tento měsíc zatím nic</div>`;
  },
  posts_trend: (c) => {
    const cols = [];
    for (let i = 5; i >= -1; i--) {
      const a = new Date(c.now.getFullYear(), c.now.getMonth() - i, 1), b = new Date(c.now.getFullYear(), c.now.getMonth() - i + 1, 1);
      const list = c.posts.filter((p) => c.inRange(p, a, b));
      const nets = Object.keys(NETWORKS).map((n) => ({ n, value: list.filter((p) => hasNet(p, n)).length })).filter((x) => x.value);
      cols.push({ label: a.toLocaleDateString(LOCALE, { month: "short" }), current: i === 0, parts: nets.map((x) => ({ value: x.value, color: netColor(x.n) })),
        tip: [a.toLocaleDateString(LOCALE, { month: "long", year: "numeric" }), t("{n} příspěvků", { n: list.length }), ...nets.map((x) => `${NETWORKS[x.n].label}: ${x.value}`)].join("\n") });
    }
    const used = Object.keys(NETWORKS).filter((n) => cols.some((col) => col.tip.includes(NETWORKS[n].label + ":")));
    return columns(cols, { empty: "Zatím žádné naplánované příspěvky" }) + (used.length > 1 ? legend(used.map((n) => ({ label: NETWORKS[n].label, color: netColor(n) }))) : "");
  },
  week_strip: (c) => {
    const today = dayKey(c.now);
    return `<div class="week-strip">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const d = addDays(c.wk0, i), k = dayKey(d);
      const list = c.posts.filter((p) => p.scheduled_at && dayKey(p.scheduled_at) === k);
      return `<div class="ws-day ${k === today ? "today" : ""} ${k < today ? "past" : ""}">
        <div class="ws-h"><span>${DOW[i]}</span><b>${d.getDate()}</b></div>
        ${list.slice(0, 3).map((p) => `<div class="ws-post" data-post="${p.id}" style="--c:${netColor(netsOf(p)[0])}"><span class="ws-t">${fmtTime(p.scheduled_at)}</span><span class="ws-n">${esc(p.title)}</span><span class="ws-st" style="background:${STATUS_COLORS[p.status]}" title="${esc(STATUSES[p.status])}"></span></div>`).join("")}
        ${list.length > 3 ? `<a href="#/calendar" class="ws-more">${t("+{n} další", { n: list.length - 3 })}</a>` : ""}
        ${!list.length ? `<div class="ws-empty">–</div>` : ""}</div>`;
    }).join("")}</div>`;
  },
  work_months: (c, wc) => {
    if (!wc) return workBlank();
    const byClient = S.isAdmin && S.clientId === "all";
    const cols = wc.months.map((m, i) => {
      let parts = [{ value: m.hours, color: "var(--chart-1)" }], lines = [];
      if (byClient) {
        parts = S.clients.map((cl) => { const pids = new Set(S.projects.filter((p) => p.client_id === cl.id).map((p) => p.id)); const h = m.list.filter((e) => pids.has(e.project_id)).reduce((a, e) => a + Number(e.hours || 0), 0); return { value: h, color: clientColor(cl), label: cl.name }; }).filter((p) => p.value);
        lines = parts.map((p) => `${p.label}: ${fmtHours(p.value)}`);
      }
      return { label: m.label, current: i === 5, parts, tip: [m.long, `${fmtHours(m.hours)} · ${fmtMoney(Math.round(m.amount))}`, ...lines].join("\n") };
    });
    const used = byClient ? S.clients.filter((cl) => cols.some((col) => col.tip.includes(`\n${cl.name}:`))) : [];
    return `<div class="work-head"><div><b>${fmtHours(wc.months[5].hours)}</b><span>${t("tento měsíc")}</span></div><div><b>${fmtHours(wc.weeks[7].hours)}</b><span>${t("tento týden")}</span></div><div><b>${fmtHours(wc.total.hours)}</b><span>${t("celkem")}</span></div></div>
      ${columns(cols, { fmt: (v) => fmtHours(v), empty: "Zatím žádná vykázaná práce" })}${used.length > 1 ? legend(used.map((cl) => ({ label: cl.name, color: clientColor(cl) }))) : ""}`;
  },
  work_weeks: (c, wc) => wc ? columns(wc.weeks.map((w, i) => ({ label: w.label, current: i === 7, parts: [{ value: w.hours, color: "var(--chart-1)" }], tip: `${w.long}\n${fmtHours(w.hours)} · ${fmtMoney(Math.round(w.amount))}` })), { fmt: (v) => fmtHours(v), empty: "Zatím žádná vykázaná práce" }) : workBlank(),
  work_clients: (c, wc) => {
    if (!wc) return workBlank();
    const m = wc.months[5];
    const rows = S.clients.map((cl) => { const pids = new Set(S.projects.filter((p) => p.client_id === cl.id).map((p) => p.id)); const s = sumWork(m.list.filter((e) => pids.has(e.project_id))); return { cl, label: cl.name, value: s.hours, color: clientColor(cl), valueText: fmtHours(s.hours), tip: `${cl.name}\n${fmtHours(s.hours)} · ${fmtMoney(Math.round(s.amount))}`, html: `${clientAv(cl, "xs")} ${esc(cl.name)}` }; }).filter((r) => r.value).sort((a, b) => b.value - a.value);
    return rows.length ? hbars(rows) : `<div class="empty">Tento měsíc zatím nic</div>`;
  },
  clients: (c) => `<div class="grid grid-3">${S.clients.map((cl) => {
    const pids = new Set(S.projects.filter((p) => p.client_id === cl.id).map((p) => p.id));
    const cp = S.posts.filter((p) => pids.has(p.project_id));
    const mp = cp.filter((p) => c.inRange(p, c.m0, c.m1)), done = mp.filter((p) => p.status === "published").length;
    const next = cp.find((p) => p.scheduled_at && new Date(p.scheduled_at) >= c.now && p.status !== "published");
    const rev = cp.filter((p) => p.status === "review").length;
    return `<div class="client-tile click" data-client="${cl.id}" style="--cc:${clientColor(cl)}"><div class="row client-card-h">${clientAv(cl, "md")}<div class="ct-name"><h3>${esc(cl.name)}</h3><div class="muted small">${t("{a} projekty · {b} příspěvků", { a: pids.size, b: cp.length })}</div></div><div class="spacer"></div>
      ${ring(mp.length ? done / mp.length : 0, { size: 44, stroke: 11, label: `${done}/${mp.length}`, color: clientColor(cl), tip: t("Tento měsíc publikováno {a} z {b}", { a: done, b: mp.length }) })}</div>
      <div class="ct-foot small">${rev ? `<span class="badge st-review">${t("{n} ke schválení", { n: rev })}</span>` : ""}<span class="muted">${next ? `${t("Další:")} <b>${esc(next.title)}</b> · ${fmtDT(next.scheduled_at)}` : t("Nic naplánováno")}</span></div>
      <button class="btn sm ct-add" data-newpost="${cl.id}" title="Nový příspěvek pro klienta">${icon("plus", "sm")} Příspěvek</button></div>`;
  }).join("") || `<div class="empty">Zatím žádní klienti. <a href="#/clients">Přidat klienta</a></div>`}</div>`,
};
const WIDGET_LINKS = { upcoming: ["#/calendar", "Kalendář →"], review_list: ["#/posts", "Příspěvky →"], week_strip: ["#/calendar", "Kalendář →"], work_months: ["#/work", "Výkazy →"], work_weeks: ["#/work", "Výkazy →"], work_clients: ["#/work", "Výkazy →"], clients: ["#/clients", "Spravovat →"] };

function tileHTML(w, c, wc) {
  const def = WIDGETS[w.id], isKpi = w.id.startsWith("kpi_");
  const link = WIDGET_LINKS[w.id];
  return `<section class="card tile sz-${w.size} ${isKpi ? "tile-kpi" : ""}" data-tile="${w.id}">
    ${isKpi ? "" : `<div class="tile-h"><h3>${icon(def.icon, "sm")} ${t(def.title)}</h3>${link ? `<a href="${link[0]}" class="small">${t(link[1])}</a>` : ""}</div>`}
    <div class="tile-b">${W[w.id](c, wc)}</div></section>`;
}

function viewDashboard(v) {
  const c = dashCtx();
  const now = c.now;
  const client = S.clients.find((x) => x.id === S.clientId);
  const greet = t(now.getHours() < 12 ? "Dobré ráno" : now.getHours() < 18 ? "Dobré odpoledne" : "Dobrý večer");
  const layout = (S.isAdmin ? adminLayout() : CLIENT_LAYOUT).filter((w) => !w.hidden && widgetAvailable(w.id));
  const needWork = layout.some((w) => WIDGETS[w.id].work);

  v.innerHTML = `
  <div class="page-head"><div><div class="eyebrow">${now.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })}</div><h1>${greet}, ${esc((S.profile.full_name || "").split(" ")[0])}</h1>
    <div class="muted sub">${client ? esc(client.name) : S.isAdmin ? t("Přehled všech klientů") : ""}</div></div>
    ${S.isAdmin ? `<div class="spacer"></div><a class="btn" href="#/settings/layout">${icon("settings", "sm")} Upravit přehled</a>` : ""}</div>
  ${!S.isAdmin && c.review.length ? `<div class="card note" style="margin-bottom:16px"><h3>${icon("clock")} ${t("Čeká na vaše schválení ({n})", { n: c.review.length })}</h3>${timeline(c.review)}</div>` : ""}
  <div class="dash-grid">${layout.map((w) => tileHTML(w, c, needWork && S.workLoaded ? workCtx() : null)).join("") || `<div class="card empty sz-l">${t("Všechny dlaždice jsou skryté.")} ${S.isAdmin ? `<a href="#/settings/layout">${t("Upravit přehled")}</a>` : ""}</div>`}</div>`;
  bindDash(v);
  if (needWork) {
    loadWork().then(() => {
      S.workLoaded = true;
      if (!v.isConnected || !location.hash.match(/^(#\/dashboard|#?$)/)) return;
      const wc = workCtx();
      for (const w of layout) if (WIDGETS[w.id].work) { const el = $(`[data-tile="${w.id}"] .tile-b`, v); if (el) { el.innerHTML = W[w.id](c, wc); bindDash(el); } }
    }).catch(() => {});
  }
}
function bindDash(root) {
  bindPostClicks(root);
  $$("[data-client]", root).forEach((el) => (el.onclick = () => setScope(el.dataset.client, "all")));
  $$("[data-newpost]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); postModal(null, { client_id: b.dataset.newpost }); }));
  $$("[data-wfrom]", root).forEach((a) => (a.onclick = () => { S.wp = { preset: "custom", from: a.dataset.wfrom, to: a.dataset.wto }; }));
  $$("[data-status]", root).forEach((el) => (el.onclick = () => { S.filters.status = el.dataset.status; S.filters.when = "all"; location.hash = "#/posts"; }));
}

// ---------- Úprava rozložení (Nastavení) ----------
const SIZE_LABELS = [["s", "Malá"], ["m", "Střední"], ["l", "Široká"]];
function layoutCard() {
  return `<div class="card layout-card" id="layoutCard">
    <div class="row"><h3 style="margin:0">${icon("dashboard", "sm")} Rozložení přehledu</h3><div class="spacer"></div>
      <span class="small muted" id="layoutSaved"></span>
      <button type="button" class="btn sm" id="layoutReset">Obnovit výchozí</button>
      <a class="btn sm" href="#/dashboard">Zobrazit přehled</a></div>
    <p class="small muted" style="margin:6px 0 14px">Dlaždice přesunete chycením za úchyt ${icon("grip", "sm")} (na mobilu podržte a táhněte). Okem dlaždici skryjete nebo zobrazíte, velikost určuje šířku na přehledu. Změny se ukládají hned.</p>
    <div class="layout-ed" id="layoutEd"></div></div>`;
}
function renderLayoutEditor(root) {
  const ed = $("#layoutEd", root);
  ed.innerHTML = adminLayout().map((w) => {
    const def = WIDGETS[w.id];
    const note = def.all ? t("jen při zobrazení všech klientů") : "";
    return `<div class="le-tile sz-${w.size} ${w.hidden ? "off" : ""}" data-w="${w.id}">
      <button type="button" class="le-grip" data-handle aria-label="${esc(t("Přesunout"))}" title="${esc(t("Přesunout (šipky nahoru/dolů)"))}">${icon("grip")}</button>
      <div class="le-main"><div class="le-title">${icon(def.icon, "sm")}<span>${t(def.title)}</span></div>${note ? `<div class="le-note">${note}</div>` : ""}
        <div class="le-ctrl"><div class="seg">${SIZE_LABELS.map(([k, l]) => `<button type="button" class="btn ${w.size === k ? "on" : ""}" data-size="${k}">${t(l)}</button>`).join("")}</div>
        <button type="button" class="btn icon sm le-eye" data-toggle aria-pressed="${!w.hidden}" title="${esc(t(w.hidden ? "Zobrazit" : "Skrýt"))}" aria-label="${esc(t(w.hidden ? "Zobrazit" : "Skrýt"))}">${icon(w.hidden ? "eyeoff" : "eye", "sm")}</button></div></div></div>`;
  }).join("");
}
function bindLayoutEditor(root) {
  const ed = $("#layoutEd", root), saved = $("#layoutSaved", root);
  let timer;
  const persist = () => {
    saved.textContent = t("Ukládám…");
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await saveDashLayout(); saved.textContent = t("Uloženo"); }
      catch (e) { saved.textContent = ""; toast(t("Rozložení se nepodařilo uložit: ") + e.message, "err"); }
    }, 400);
  };
  const syncOrder = () => { const order = $$("[data-w]", ed).map((el) => el.dataset.w); S.dashLayout.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); persist(); };
  const item = (el) => S.dashLayout.find((w) => w.id === el.closest("[data-w]").dataset.w);
  ed.addEventListener("click", (e) => {
    const sz = e.target.closest("[data-size]"), tg = e.target.closest("[data-toggle]");
    if (sz) { item(sz).size = sz.dataset.size; renderLayoutEditor(root); persist(); }
    if (tg) { const w = item(tg); w.hidden = !w.hidden; renderLayoutEditor(root); persist(); $(`[data-w="${w.id}"] [data-toggle]`, ed)?.focus(); }
  });
  // klávesnice: šipky přesouvají dlaždici
  ed.addEventListener("keydown", (e) => {
    const h = e.target.closest("[data-handle]");
    if (!h || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const el = h.closest("[data-w]"), back = e.key === "ArrowUp" || e.key === "ArrowLeft";
    const sib = back ? el.previousElementSibling : el.nextElementSibling;
    if (!sib) return;
    back ? sib.before(el) : sib.after(el);
    h.focus(); syncOrder();
  });
  sortable(ed, syncOrder);
  $("#layoutReset", root).onclick = async () => {
    if (!(await confirmDialog(t("Vrátit přehled do výchozího rozložení?"), "Obnovit"))) return;
    S.dashLayout = DEFAULT_LAYOUT.map((w) => ({ ...w }));
    renderLayoutEditor(root); persist();
  };
}

// Přetahování myší i prstem (Pointer Events) – drží se za úchyt [data-handle]
function sortable(container, onEnd) {
  container.addEventListener("pointerdown", (e) => {
    const handle = e.target.closest("[data-handle]");
    if (!handle || (e.pointerType === "mouse" && e.button !== 0)) return;
    const el = handle.closest("[data-w]");
    e.preventDefault();
    const pid = e.pointerId;
    const r = el.getBoundingClientRect();
    const offX = e.clientX - r.left, offY = e.clientY - r.top;
    const ghost = el.cloneNode(true);
    ghost.classList.add("le-ghost");
    Object.assign(ghost.style, { width: r.width + "px", height: r.height + "px" });
    document.body.append(ghost);
    el.classList.add("le-src");
    let lastX = e.clientX, lastY = e.clientY, raf = 0, moved = false, lastOver = null;
    const place = (x, y) => { ghost.style.transform = `translate(${x - offX}px, ${y - offY}px) rotate(1.2deg)`; };
    place(e.clientX, e.clientY);
    const flip = (fn) => { // plynulé posunutí ostatních dlaždic
      const items = $$("[data-w]", container), before = new Map(items.map((n) => [n, n.getBoundingClientRect()]));
      fn();
      for (const n of items) {
        if (n === el) continue;
        const a = before.get(n), b = n.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (dx || dy) n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 160, easing: "ease-out" });
      }
    };
    const tick = () => {
      raf = 0;
      const over = document.elementFromPoint(lastX, lastY)?.closest("[data-w]");
      if (over && over !== el && over !== lastOver && container.contains(over)) {
        const items = $$("[data-w]", container);
        flip(() => (items.indexOf(el) < items.indexOf(over) ? over.after(el) : over.before(el)));
        moved = true;
      }
      lastOver = over === el ? null : over;
      // okraj obrazovky = posun stránky
      const edge = 70;
      if (lastY < edge) scrollBy(0, -10); else if (lastY > innerHeight - edge) scrollBy(0, 10);
    };
    const move = (ev) => { if (ev.pointerId !== pid) return; ev.preventDefault(); lastX = ev.clientX; lastY = ev.clientY; place(lastX, lastY); if (!raf) raf = requestAnimationFrame(tick); };
    // posluchače na dokumentu: přesunutím prvku v DOM se ztrácí zachycení ukazatele
    const up = (ev) => {
      if (ev.pointerId !== pid) return;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      cancelAnimationFrame(raf);
      ghost.remove(); el.classList.remove("le-src");
      if (moved) onEnd();
    };
    document.addEventListener("pointermove", move, { passive: false });
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
  });
}

// ---------------------------------------------------------------------
//  Kalendář
// ---------------------------------------------------------------------
function viewCalendar(v) {
  const posts = scopedPosts().filter((p) => !S.filters.network || hasNet(p, S.filters.network));
  const ref = S.cal;
  const mobile = isMobile();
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
    title = ref.toLocaleDateString(LOCALE, { month: "long", year: "numeric" });
  }
  const byDay = {};
  posts.forEach((p) => { if (p.scheduled_at) (byDay[dayKey(p.scheduled_at)] ||= []).push(p); });
  const today = dayKey(new Date());
  const unscheduled = posts.filter((p) => !p.scheduled_at);
  const showClient = S.isAdmin && S.clientId === "all";
  // Na mobilu je v měsíčním pohledu vybraný den, jehož příspěvky se vypíší pod kalendářem
  if (mobile && S.calMode === "month" && (!S.calSel || !days.some((d) => dayKey(d) === S.calSel))) {
    const inMonth = days.filter((d) => d.getMonth() === ref.getMonth()).map(dayKey);
    S.calSel = inMonth.includes(today) ? today : inMonth[0];
  }
  const chip = (p) => `<div class="chip" style="--c:${NETWORKS[netsOf(p)[0]]?.color}" data-post="${p.id}" ${S.isAdmin && !mobile ? 'draggable="true"' : ""}>
    <span class="ct">${fmtTime(p.scheduled_at)} ${esc(p.title)}</span>
    <span class="cm">${esc(netLabels(p))} · ${STATUSES[p.status]}${showClient ? " · " + esc(clientOf(p.project_id)?.name || "") : ""}</span></div>`;
  const dots = (list) => list.length ? `<div class="dots">${list.slice(0, 4).map((p) => `<i style="--c:${NETWORKS[netsOf(p)[0]]?.color}"></i>`).join("")}${list.length > 4 ? `<em class="more">+</em>` : ""}</div>` : "";
  const longDay = (k) => { const t = new Date(k + "T12:00").toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" }); return t[0].toUpperCase() + t.slice(1); };

  let body;
  if (mobile && S.calMode === "week") {
    body = `<div class="agenda">${days.map((d) => {
      const k = dayKey(d), list = byDay[k] || [];
      return `<div class="aday ${k === today ? "today" : ""}"><div class="ahead">${longDay(k)}<div class="spacer"></div>
        ${S.isAdmin ? `<button class="btn ghost icon sm" data-add="${k}" aria-label="Přidat příspěvek">${icon("plus", "sm")}</button>` : ""}</div>
        ${list.map(chip).join("") || `<div class="small muted">Nic naplánováno</div>`}</div>`;
    }).join("")}</div>`;
  } else {
    body = `<div class="cal ${S.calMode}">
      ${DOW.map((d) => `<div class="dow">${d}</div>`).join("")}
      ${days.map((d) => {
        const k = dayKey(d), list = byDay[k] || [];
        const other = S.calMode === "month" && d.getMonth() !== ref.getMonth();
        return `<div class="day ${other ? "other" : ""} ${k === today ? "today" : ""} ${mobile && k === S.calSel ? "sel" : ""} ${S.isAdmin ? "addable" : ""}" data-day="${k}" title="${S.isAdmin && !mobile ? "Klikněte pro nový příspěvek" : ""}">
          <span class="dnum">${d.getDate()}</span>
          ${mobile ? dots(list) : list.map(chip).join("")}
        </div>`;
      }).join("")}
    </div>`;
    if (mobile) {
      const list = byDay[S.calSel] || [];
      body += `<div class="card day-panel"><div class="row" style="margin-bottom:4px"><h3 style="margin:0">${longDay(S.calSel)}</h3><div class="spacer"></div>
        ${S.isAdmin ? `<button class="btn sm" data-add="${S.calSel}">${icon("plus", "sm")} Přidat</button>` : ""}</div>
        ${timeline(list, "Na tento den není nic naplánováno")}</div>`;
    }
  }

  v.innerHTML = `
  <div class="page-head"><h1>Obsahový kalendář</h1></div>
  <div class="cal-head">
    <h2>${title}</h2>
    <div class="cal-nav"><button class="btn icon sm" id="calPrev" aria-label="Předchozí">${icon("left", "sm")}</button><button class="btn sm" id="calToday">Dnes</button><button class="btn icon sm" id="calNext" aria-label="Další">${icon("right", "sm")}</button></div>
    <div class="spacer"></div>
    <select class="inline" id="calNet"><option value="">Všechny sítě</option>${options(NETWORKS, S.filters.network)}</select>
    <div class="seg"><button class="btn ${S.calMode === "month" ? "on" : ""}" data-mode="month">Měsíc</button><button class="btn ${S.calMode === "week" ? "on" : ""}" data-mode="week">Týden</button></div>
  </div>
  ${body}
  <div class="legend small">${Object.entries(NETWORKS).filter(([k]) => k !== "other").map(([k]) => netBadge(k)).join("")}
    ${S.isAdmin && !mobile ? `<span class="muted">· Příspěvky lze přetáhnout na jiný den.</span>` : ""}</div>
  ${unscheduled.length ? `<div class="card" style="margin-top:18px"><h3>${t("Nenaplánované ({n})", { n: unscheduled.length })}</h3>${timeline(unscheduled)}</div>` : ""}`;

  const redraw = () => { viewCalendar(v); hydrateMedia(v); };
  const shift = (dir) => {
    if (S.calMode === "week") S.cal = addDays(S.cal, dir * 7);
    else S.cal = new Date(S.cal.getFullYear(), S.cal.getMonth() + dir, 1);
    S.calSel = null; redraw();
  };
  $("#calPrev").onclick = () => shift(-1);
  $("#calNext").onclick = () => shift(1);
  $("#calToday").onclick = () => { S.cal = new Date(); S.calSel = today; redraw(); };
  $("#calNet").onchange = (e) => { S.filters.network = e.target.value; redraw(); };
  $$("[data-mode]", v).forEach((b) => (b.onclick = () => { S.calMode = b.dataset.mode; if (S.calSel) S.cal = new Date(S.calSel + "T12:00"); redraw(); }));
  $$("[data-add]", v).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); postModal(null, { date: b.dataset.add }); }));
  bindPostClicks(v);

  // Přejetí prstem doleva/doprava = další/předchozí měsíc či týden
  if (mobile) {
    const area = $(".cal, .agenda", v);
    let x0 = null, y0 = null;
    area.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    area.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shift(dx < 0 ? 1 : -1);
    }, { passive: true });
    $$(".day", v).forEach((day) => (day.onclick = () => { S.calSel = day.dataset.day; redraw(); }));
    return;
  }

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
        await guarded(() => api.update("posts", post.id, { scheduled_at: nd.toISOString(), reminder_sent_at: null }), t("Příspěvek přesunut na {d}", { d: fmtDate(nd) }));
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
    (!f.status || p.status === f.status) && (!f.network || hasNet(p, f.network)) &&
    (!q || `${p.title} ${p.content} ${p.hashtags}`.toLowerCase().includes(q)) &&
    (f.when === "all" || (f.when === "upcoming" ? !p.scheduled_at || new Date(p.scheduled_at) >= addDays(now, -1) : p.scheduled_at && new Date(p.scheduled_at) < now)));
  if (f.when === "past") list = list.reverse();
  return list;
}
function viewPosts(v) {
  v.innerHTML = `
  <div class="page-head"><h1>Příspěvky</h1><div class="spacer"></div>
    <button class="btn" id="csv">${icon("download", "sm")} Export CSV</button>${S.isAdmin ? `<button class="btn primary" id="newPost">${icon("plus", "sm")} Nový příspěvek</button>` : ""}</div>
  <div class="card">
    <div class="row filters" style="margin-bottom:12px">
      <input id="fq" type="search" placeholder="Hledat v textu…" style="max-width:240px" value="${esc(S.filters.q)}">
      <select class="inline" id="fwhen">${options({ upcoming: "Nadcházející", past: "Proběhlé", all: "Vše" }, S.filters.when)}</select>
      <select class="inline" id="fstatus"><option value="">Všechny stavy</option>${options(STATUSES, S.filters.status)}</select>
      <select class="inline" id="fnet"><option value="">Všechny sítě</option>${options(NETWORKS, S.filters.network)}</select>
    </div>
    <div class="table-wrap" id="postTable"></div>
  </div>`;
  const draw = () => {
    const list = filteredPosts();
    $("#postTable").innerHTML = list.length ? `<table class="t cards posts"><thead><tr><th></th><th>Příspěvek</th><th>Síť</th><th>Formát</th><th>Publikace</th><th>Stav</th></tr></thead><tbody>
      ${list.map((p) => { const c = clientOf(p.project_id); return `<tr class="click" data-post="${p.id}">
        <td class="c-th">${p.media?.[0] ? mediaTag(p.media[0], "thumb") : `<div class="thumb">${icon("posts", "sm")}</div>`}</td>
        <td class="c-main"><b>${esc(p.title)}</b><div class="small muted">${esc(c?.name || "")} · ${esc(projectById(p.project_id)?.name || "")}${p.media?.length > 1 ? ` · ${t("{n} médií", { n: p.media.length })}` : ""}${S.isAdmin && p.estimate_hours ? ` · ${t("odhad {h}", { h: fmtHours(p.estimate_hours) })}` : ""}</div></td>
        <td class="c-net">${netBadges(p)}</td><td class="c-fmt">${FORMATS[p.format] || ""}</td><td class="c-date">${fmtDT(p.scheduled_at)}</td><td class="c-st">${statusBadge(p.status)}</td></tr>`; }).join("")}
      </tbody></table>` : `<div class="empty"><div class="big">${icon("posts")}</div>Žádné příspěvky neodpovídají filtru.</div>`;
    bindPostClicks($("#postTable")); hydrateMedia($("#postTable"));
  };
  draw();
  $("#fq").oninput = (e) => { S.filters.q = e.target.value; draw(); };
  $("#fwhen").onchange = (e) => { S.filters.when = e.target.value; draw(); };
  $("#fstatus").onchange = (e) => { S.filters.status = e.target.value; draw(); };
  $("#fnet").onchange = (e) => { S.filters.network = e.target.value; draw(); };
  $("#newPost") && ($("#newPost").onclick = () => postModal(null));
  $("#csv").onclick = () => {
    const rows = [["Klient", "Projekt", "Název", "Síť", "Formát", "Datum publikace", "Stav", "Text", "Hashtagy"].map((h) => t(h))];
    filteredPosts().forEach((p) => rows.push([clientOf(p.project_id)?.name, projectById(p.project_id)?.name, p.title, netLabels(p), FORMATS[p.format], fmtDT(p.scheduled_at), STATUSES[p.status], p.content, p.hashtags]));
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
  return `<div class="preview-label">${t("Náhled")} – ${esc(netLabels(d))} · ${FORMATS[d.format] || ""}</div>
    <div class="preview"><div class="ph">${clientAv(client, "md")}
      <div><b>${esc(client?.name || t("Klient"))}</b><div class="small muted">${d.scheduled_at ? fmtDT(d.scheduled_at) : t("nenaplánováno")}</div></div></div>
      ${m ? `<div class="pm">${m.type?.startsWith("video") ? `<video data-media="${esc(m.path)}" controls playsinline></video>` : `<img data-media="${esc(m.path)}" alt="">`}${d.media.length > 1 ? `<span class="count">1/${d.media.length}</span>` : ""}</div>` : ""}
      <div class="pt">${text || `<span class="muted">Text příspěvku…</span>`}${tags ? "\n\n" + tags : ""}</div></div>`;
}

async function commentsHTML(postId) {
  const list = await api.list("post_comments", { eq: { post_id: postId }, order: ["created_at"] });
  return `<h3 style="margin-top:22px">${icon("chat", "sm")} Komentáře</h3>
    <div class="comments">${list.map((c) => `<div class="comment ${c.author_id === S.profile.id ? "mine" : ""}"><div class="meta"><b>${esc(c.author_name || "")}</b> · ${fmtDT(c.created_at)}</div>${esc(c.body).replace(/\n/g, "<br>")}</div>`).join("") || `<div class="muted small">Zatím žádné komentáře.</div>`}</div>
    <div class="comment-form"><textarea id="newComment" placeholder="Napište komentář…" rows="2"></textarea><button class="btn" id="addComment">Odeslat</button></div>`;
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
  if (isNew && !S.clients.length) return toast("Nejprve přidejte klienta.", "err");
  // Klient: z příspěvku, z předvolby (karta klienta, projekt, mediaplán), z přepínače nahoře.
  // Když není jasný, musí ho administrátorka vybrat – příspěvek se tak nikdy neuloží k cizímu klientovi.
  const projsOf = (cid) => S.projects.filter((p) => p.client_id === cid);
  const presetProj = preset.project_id && projectById(preset.project_id);
  const defClient = post ? clientOf(post.project_id)?.id : presetProj?.client_id || preset.client_id || (S.clientId !== "all" ? S.clientId : "");
  const defProjectFor = (cid) => {
    if (!cid) return "";
    if (presetProj?.client_id === cid) return presetProj.id;
    const sp = S.projectId !== "all" && projectById(S.projectId);
    if (sp && sp.client_id === cid) return sp.id;
    const ps = projsOf(cid);
    return (ps.find((p) => p.status === "active") || ps[0])?.id || "";
  };
  const defDate = preset.date ? new Date(preset.date + "T10:00").toISOString() : null;
  const d = post ? JSON.parse(JSON.stringify(post)) : {
    id: uid(), project_id: defProjectFor(defClient), media_plan_id: preset.media_plan_id || null, title: "", content: "", hashtags: "",
    network: "instagram", networks: ["instagram"], format: "post", scheduled_at: defDate, status: "draft", media: [], estimate_hours: null,
  };
  d.client_id = defClient || "";
  d.networks = netsOf(d);
  const hadNetworks = !!post && "networks" in post;
  const uploaded = [];
  const note = isNew ? "" : await api.getNote(d.id).catch(() => "");
  const clientOptions = () => `${d.client_id ? "" : `<option value="">— ${t("vyberte klienta")} —</option>`}` + S.clients.filter((c) => !c.archived || c.id === d.client_id).map((c) => `<option value="${c.id}" ${c.id === d.client_id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  const projectOptions = () => !d.client_id ? `<option value="">—</option>` : projsOf(d.client_id).map((p) => `<option value="${p.id}" ${p.id === d.project_id ? "selected" : ""}>${esc(p.name)}</option>`).join("")
    + (projsOf(d.client_id).some((p) => p.name === GENERAL_PROJECT) ? "" : `<option value="" ${d.project_id ? "" : "selected"}>${t("Bez projektu (obecné příspěvky)")}</option>`);
  const planOptions = () => `<option value="">— bez mediaplánu —</option>` + S.plans.filter((p) => p.project_id === d.project_id).map((p) => `<option value="${p.id}" ${p.id === d.media_plan_id ? "selected" : ""}>${esc(p.title)}</option>`).join("");

  const m = openModal({
    wide: true, title: isNew ? "Nový příspěvek" : "Upravit příspěvek",
    body: `<div class="post-layout"><div>
      <form id="postForm" class="form-grid">
        <label class="field full">Název (interní)<input name="title" required value="${esc(d.title)}" placeholder="např. Představení nového menu"></label>
        <label class="field">Klient<select name="client_id" required>${clientOptions()}</select></label>
        <label class="field">Projekt<select name="project_id">${projectOptions()}</select></label>
        <label class="field">Mediaplán<select name="media_plan_id">${planOptions()}</select></label>
        <label class="field">Stav<select name="status">${options(STATUSES, d.status)}</select></label>
        <div class="field full">Sociální sítě <span class="hint">můžete vybrat více – jeden příspěvek pro všechny</span>
          <div class="net-picks">${Object.entries(NETWORKS).map(([k, n]) => `<label class="net-pick" style="--c:${netColor(k)}"><input type="checkbox" name="networks" value="${k}" ${d.networks.includes(k) ? "checked" : ""}><i></i>${esc(n.label)}</label>`).join("")}</div></div>
        <label class="field">Formát<select name="format">${options(FORMATS, d.format)}</select></label>
        <label class="field">Datum a čas publikace<input type="datetime-local" name="scheduled_at" value="${toLocalInput(d.scheduled_at)}"></label>
        <label class="field">Odhad pracnosti (h)<input type="number" name="estimate_hours" min="0" step="0.25" inputmode="decimal" value="${d.estimate_hours ?? ""}" placeholder="např. 2"></label>
        <label class="field">${isNew ? "Odpracovaný čas (h)" : "Přidat odpracovaný čas (h)"}<input type="number" name="log_hours" min="0" step="0.25" inputmode="decimal" placeholder="např. 1,5"></label>
        <div class="field hint-cell"><span class="hint">Zapíše se do výkazu práce k tomuto příspěvku.</span></div>
        <label class="field full">Text příspěvku<textarea name="content" rows="7" placeholder="Co chcete sdělit?">${esc(d.content)}</textarea><div class="counter" id="counter"></div></label>
        <label class="field full">Hashtagy<input name="hashtags" value="${esc(d.hashtags)}" placeholder="#kava #praha"></label>
        <div class="full"><div class="section-label">Fotografie a videa</div>
          <div class="dropzone" id="dz" role="button" tabindex="0">${icon("upload")}
            <b class="dz-desk">Přetáhněte sem fotky nebo videa, nebo klikněte pro výběr</b>
            <b class="dz-touch">Klepněte a vyberte fotky nebo videa</b>
            <div class="small">JPG, PNG, GIF, MP4, MOV · max. ${MAX_UPLOAD_MB} MB na soubor</div></div>
          <input type="file" id="fileIn" accept="image/*,video/*" multiple hidden>
          <div class="media-grid" id="mediaGrid"></div></div>
        <label class="field full">Interní poznámka <span class="hint">vidíte jen vy, klient ne</span><textarea name="note" rows="2">${esc(note)}</textarea></label>
        <label class="check full"><input type="checkbox" id="notifyChk" ${d.status === "review" && (isNew || post.status !== "review") ? "checked" : ""}> Po uložení poslat klientovi e-mail <span class="muted small" id="notifyHint"></span></label>
      </form>
      ${isNew ? "" : `<div class="post-work-box"><div class="row"><h3 style="margin:0">${icon("work", "sm")} Výkaz práce</h3><div class="spacer"></div><button type="button" class="btn sm" id="addPostWork">${icon("plus", "sm")} Vykázat práci</button></div><div id="postWork"><div class="small muted">Načítám…</div></div></div>`}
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
    const est = fd.get("estimate_hours");
    Object.assign(d, { client_id: fd.get("client_id"), estimate_hours: est === "" || est === null ? null : Number(est), title: fd.get("title"), project_id: fd.get("project_id"), media_plan_id: fd.get("media_plan_id") || null, networks: sortNets(fd.getAll("networks")), format: fd.get("format"), scheduled_at: fromLocalInput(fd.get("scheduled_at")), status: fd.get("status"), content: fd.get("content"), hashtags: fd.get("hashtags") });
    d.network = d.networks[0] || d.network;
  };
  const update = () => {
    read();
    const len = (d.content + (d.hashtags ? "\n\n" + d.hashtags : "")).length;
    // limit podle nejpřísnější vybrané sítě
    const strict = netsOf(d).reduce((a, n) => (NETWORKS[n].limit < NETWORKS[a].limit ? n : a), netsOf(d)[0] || "other");
    const lim = NETWORKS[strict].limit;
    const c = $("#counter", m.el);
    c.textContent = `${len} / ${lim.toLocaleString(LOCALE)} ${t("znaků")} (${NETWORKS[strict].label})`;
    c.classList.toggle("over", len > lim);
    const cl = S.clients.find((c) => c.id === d.client_id);
    $("#preview", m.el).innerHTML = previewHTML(d, cl);
    hydrateMedia($("#preview", m.el));
    $("#notifyHint", m.el).textContent = cl?.notification_emails?.length ? `(${cl.notification_emails.join(", ")})` : "(klient nemá nastavený e-mail)";
  };
  const drawMedia = () => {
    $("#mediaGrid", m.el).innerHTML = d.media.map((x, i) => `<div class="media-item" title="${esc(x.name)} · ${fmtSize(x.size || 0)}">${mediaTag(x)}${x.type?.startsWith("video") ? `<span class="vbadge">▶ video</span>` : ""}<button type="button" class="rm" data-rm="${i}" aria-label="Odebrat">${icon("x")}</button></div>`).join("");
    $$("[data-rm]", m.el).forEach((b) => (b.onclick = () => { d.media.splice(+b.dataset.rm, 1); drawMedia(); update(); }));
    hydrateMedia($("#mediaGrid", m.el));
  };
  const addFiles = async (files) => {
    const cid = d.client_id;
    if (!cid) return toast("Nejprve vyberte klienta.", "err");
    for (const file of files) {
      if (!/^(image|video)\//.test(file.type)) { toast(`${file.name}: ${t("podporovány jsou jen obrázky a videa.")}`, "err"); continue; }
      if (file.size > MAX_UPLOAD_MB * 1048576) { toast(t("{f} je větší než {n} MB.", { f: file.name, n: MAX_UPLOAD_MB }), "err"); continue; }
      const ph = document.createElement("div");
      ph.className = "media-item"; ph.innerHTML = `<div class="prog">Nahrávám…</div>`;
      $("#mediaGrid", m.el).append(ph);
      try {
        const meta = await api.upload(cid, d.id, file);
        uploaded.push(meta); d.media.push(meta);
      } catch (e) { toast(t("Nahrání {f} selhalo: {e}", { f: file.name, e: t(e.message) }), "err"); }
    }
    drawMedia(); update();
  };
  const dz = $("#dz", m.el), fi = $("#fileIn", m.el);
  dz.onclick = () => fi.click();
  dz.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fi.click(); } };
  fi.onchange = () => { addFiles([...fi.files]); fi.value = ""; };
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("over"); };
  dz.ondragleave = () => dz.classList.remove("over");
  dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("over"); addFiles([...e.dataTransfer.files]); };
  f.oninput = update;
  f.elements.client_id.onchange = () => {
    const prev = d.client_id; read();
    // fotky jsou uložené ve složce klienta – při změně klienta by je nový klient neviděl
    if (prev && d.media.length && d.client_id !== prev) { f.elements.client_id.value = d.client_id = prev; return toast("Nejprve odeberte nahrané fotky a videa, pak změňte klienta.", "err"); }
    d.project_id = defProjectFor(d.client_id); d.media_plan_id = null;
    f.elements.client_id.innerHTML = clientOptions();
    f.elements.project_id.innerHTML = projectOptions(); f.elements.media_plan_id.innerHTML = planOptions(); update();
  };
  f.elements.project_id.onchange = () => { read(); f.elements.media_plan_id.innerHTML = planOptions(); update(); };
  f.elements.status.onchange = () => { if (f.elements.status.value === "review") $("#notifyChk", m.el).checked = true; update(); };
  drawMedia(); update();
  if (!isNew) bindComments(m.el, d);
  const drawPostWork = async () => {
    const box = $("#postWork", m.el);
    if (!box) return;
    const list = await api.list("work_entries", { eq: { post_id: d.id }, order: ["work_date"] }).catch(() => []);
    const logged = sumWork(list).hours, est = Number(f.elements.estimate_hours.value || 0);
    box.innerHTML = (est ? `<div class="est-line ${logged > est ? "over" : ""}"><span>${t("Vykázáno {a} z odhadu {b}", { a: fmtHours(logged), b: fmtHours(est) })}</span><div class="bar"><i style="width:${Math.min(100, (logged / est) * 100)}%"></i></div></div>` : "") + postWorkHTML(list, true);
    $$("[data-pw]", box).forEach((el) => (el.onclick = () => workModal(list.find((x) => x.id === el.dataset.pw), { onSaved: drawPostWork })));
  };
  if (!isNew) {
    drawPostWork();
    $("#addPostWork", m.el).onclick = () => workModal(null, { project_id: d.project_id, post_id: d.id, description: d.title, work_date: d.scheduled_at ? dayKey(d.scheduled_at) : undefined, onSaved: drawPostWork });
  }

  f.onsubmit = async (e) => {
    e.preventDefault(); read();
    if (!d.client_id) return toast("Vyberte klienta.", "err");
    if (!d.networks.length) return toast("Vyberte alespoň jednu sociální síť.", "err");
    const logHours = Number(new FormData(f).get("log_hours") || 0);
    await guarded(async () => {
      // bez projektu -> obecný projekt klienta (založí se automaticky)
      if (!d.project_id) d.project_id = await generalProject(d.client_id);
      const row = { project_id: d.project_id, media_plan_id: d.media_plan_id, title: d.title, content: d.content, hashtags: d.hashtags, network: d.network, format: d.format, scheduled_at: d.scheduled_at, status: d.status, media: d.media };
      // více sítí posíláme jen když jsou potřeba (jedna síť funguje i před spuštěním SQL doplnění)
      if (d.networks.length > 1 || hadNetworks) row.networks = d.networks;
      // odhad posíláme jen když se používá (funguje i před spuštěním SQL doplnění)
      if (d.estimate_hours !== null || (post && "estimate_hours" in post)) row.estimate_hours = d.estimate_hours;
      if (!isNew && post.scheduled_at !== d.scheduled_at) row.reminder_sent_at = null;
      if (isNew) await api.insert("posts", { id: d.id, ...row });
      else await api.update("posts", d.id, row);
      if (logHours > 0) await api.insert("work_entries", { project_id: d.project_id, post_id: d.id, work_date: dayKey(new Date()), hours: logHours, rate: rateOrNull(await defaultRate(d.project_id)), description: d.title });
      const newNote = new FormData(f).get("note");
      if (newNote !== note) await api.setNote(d.id, newNote);
      // odstranit z úložiště soubory, které uživatel odebral
      (post?.media || []).filter((x) => !d.media.find((y) => y.path === x.path)).forEach((x) => api.removeMedia(x.path));
    });
    saved = true;
    if ($("#notifyChk", m.el).checked) {
      try {
        const r = await api.notify(d.id, d.status === "review" ? "new" : "status");
        toast(r?.skipped ? "E-mail neodeslán (klient má notifikace vypnuté nebo nemá e-mail)." : r?.ok === false ? t("E-mail se nepodařilo odeslat: ") + r.error : "Klientovi byl odeslán e-mail.", r?.ok === false ? "err" : "ok");
      } catch (err) { toast(t("E-mail se nepodařilo odeslat: ") + err.message, "err"); }
    } else toast("Příspěvek uložen", "ok");
    m.close(); refresh();
  };
  $("#delPost", m.el) && ($("#delPost", m.el).onclick = async () => {
    if (!(await confirmDialog(t("Opravdu smazat příspěvek „{x}“?", { x: esc(d.title) })))) return;
    await guarded(() => api.remove("posts", d.id), "Příspěvek smazán");
    (post.media || []).forEach((x) => api.removeMedia(x.path));
    saved = true; m.close(); refresh();
  });
  $("#dupPost", m.el) && ($("#dupPost", m.el).onclick = () => {
    m.close();
    const copy = { ...post, id: undefined, title: post.title + " (" + t("kopie") + ")", status: "draft", media: [] };
    postModalFrom(copy);
  });
}
// Duplikace: otevře editor s předvyplněnými hodnotami (média se nekopírují)
async function postModalFrom(tpl) {
  await postModal(null, { project_id: tpl.project_id, media_plan_id: tpl.media_plan_id });
  const f = $("#postForm");
  if (!f) return;
  for (const k of ["title", "content", "hashtags", "format", "media_plan_id", "estimate_hours"]) if (f.elements[k] && tpl[k] != null) f.elements[k].value = tpl[k];
  const nets = netsOf(tpl);
  $$('input[name="networks"]', f).forEach((x) => (x.checked = nets.includes(x.value)));
  f.elements.scheduled_at.value = toLocalInput(tpl.scheduled_at);
  f.dispatchEvent(new Event("input"));
}

async function clientPostModal(post) {
  const client = clientOf(post.project_id);
  const work = await api.list("work_entries", { eq: { post_id: post.id }, order: ["work_date"] }).catch(() => []);
  const pending = work.filter((e) => !e.approved_at), pend = sumWork(pending);
  const m = openModal({
    wide: true, title: esc(post.title),
    body: `<div class="post-layout"><div>
      <div class="grid grid-2 keep2" style="gap:12px;margin-bottom:16px">
        <div><div class="small muted">Projekt</div><b>${esc(projectById(post.project_id)?.name || "")}</b></div>
        <div><div class="small muted">Stav</div>${statusBadge(post.status)}</div>
        <div><div class="small muted">${netsOf(post).length > 1 ? t("Sítě / formát") : t("Síť / formát")}</div>${netBadges(post)} · ${FORMATS[post.format]}</div>
        <div><div class="small muted">Publikace</div><b>${fmtDT(post.scheduled_at)}</b></div>
      </div>
      ${post.media?.length ? `<div class="small muted">${t("Média")} (${post.media.length})</div><div class="media-grid">${post.media.map((x) => `<a class="media-item" data-media="${esc(x.path)}" target="_blank" rel="noopener" title="${t("Otevřít")} ${esc(x.name)}">${mediaTag(x)}${x.type?.startsWith("video") ? `<span class="vbadge">▶ video</span>` : ""}</a>`).join("")}</div>` : ""}
      ${post.status === "review" ? `<div class="card note" style="margin-top:16px"><h3>Schválení příspěvku</h3>
        <textarea id="reviewNote" placeholder="Volitelný komentář (např. co upravit)…" style="min-height:60px"></textarea>
        ${pending.length ? `<label class="check" style="margin-top:10px"><input type="checkbox" id="approveWork" checked> ${t("Zároveň odsouhlasit výkaz práce ({h} · {a})", { h: fmtHours(pend.hours), a: fmtMoney(Math.round(pend.amount)) })}</label>` : ""}
        <div class="row" style="margin-top:10px"><button class="btn success" id="approve" style="flex:1">${icon("check", "sm")} Schválit</button><button class="btn danger" id="reject" style="flex:1">Vrátit k úpravě</button></div></div>` : ""}
      ${work.length ? `<div class="post-work-box"><div class="row"><h3 style="margin:0">${icon("work", "sm")} Výkaz práce</h3><div class="spacer"></div>
        ${pending.length && post.status !== "review" ? `<button class="btn sm success" id="approveWorkBtn">${icon("check", "sm")} Odsouhlasit výkaz</button>` : ""}</div>${postWorkHTML(work, false)}</div>` : ""}
      <div id="commentsBox">${await commentsHTML(post.id)}</div>
    </div><div>${previewHTML(post, client)}</div></div>`,
    footer: `<div class="spacer"></div><button class="btn" data-close>Zavřít</button>`,
  });
  bindComments(m.el, post);
  const review = async (status) => {
    const note = $("#reviewNote", m.el).value.trim();
    if (status === "rejected" && !note) return toast("Napište prosím, co je potřeba upravit.", "err");
    const withWork = status === "approved" && !!$("#approveWork", m.el)?.checked;
    await guarded(() => api.reviewPost(post.id, status, note, withWork), status === "approved" ? (withWork ? "Příspěvek i výkaz práce schváleny, děkujeme!" : "Příspěvek schválen, děkujeme!") : "Příspěvek vrácen k úpravě");
    api.notify(post.id, "status").catch((e) => console.warn("notify", e));
    m.close(); refresh();
  };
  $("#approve", m.el) && ($("#approve", m.el).onclick = () => review("approved"));
  $("#reject", m.el) && ($("#reject", m.el).onclick = () => review("rejected"));
  $("#approveWorkBtn", m.el) && ($("#approveWorkBtn", m.el).onclick = async () => {
    await guarded(() => api.approvePostWork(post.id), "Výkaz práce odsouhlasen, děkujeme!");
    m.close(); clientPostModal(post);
  });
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
    <div class="small" style="margin:8px 0">${fmtDate(pl.period_start)} – ${fmtDate(pl.period_end)} · ${t("rozpočet")} ${fmtMoney(pl.budget)}</div>
    <div class="tags" style="margin-bottom:10px">${(pl.channels || []).map((n) => netBadge(n)).join(" ")}</div>
    <div class="row small"><span>${done} / ${posts.length} ${t("publikováno")}</span></div>
    <div class="progress" style="margin-top:5px"><i style="width:${posts.length ? (done / posts.length) * 100 : 0}%"></i></div></div>`;
}
function viewPlans(v) {
  const plans = scopedPlans();
  v.innerHTML = `<div class="page-head"><h1>Mediaplány</h1><div class="spacer"></div>${S.isAdmin ? `<button class="btn primary" id="newPlan">${icon("plus", "sm")} Nový mediaplán</button>` : ""}</div>
    ${plans.length ? `<div class="grid grid-3">${plans.map(planCard).join("")}</div>` : `<div class="card empty"><div class="big">${icon("plans")}</div>Zatím žádné mediaplány.</div>`}`;
  $$("[data-plan]", v).forEach((el) => (el.onclick = () => (location.hash = "#/plans/" + el.dataset.plan)));
  $("#newPlan") && ($("#newPlan").onclick = () => planModal(null));
}
function viewPlanDetail(v, id) {
  if (typeof v === "string") [v, id] = [$("#view"), v];
  const pl = S.plans.find((p) => p.id === id);
  if (!pl) { v.innerHTML = `<div class="empty">Mediaplán nenalezen. <a href="#/plans">Zpět</a></div>`; return; }
  const posts = S.posts.filter((p) => p.media_plan_id === pl.id);
  const c = clientOf(pl.project_id);
  const byNet = (pl.channels?.length ? pl.channels : Object.keys(NETWORKS)).map((n) => [n, posts.filter((p) => hasNet(p, n)).length]);
  v.innerHTML = `
  <div class="page-head has-back"><a href="#/plans" class="btn ghost sm">${icon("left", "sm")} Mediaplány</a><h1>${esc(pl.title)}</h1><div class="spacer"></div>
    ${S.isAdmin ? `<button class="btn" id="editPlan">Upravit</button><button class="btn primary" id="addPost">${icon("plus", "sm")} Příspěvek do plánu</button>` : ""}</div>
  <div class="grid grid-2">
    <div class="card"><h3>Parametry</h3>
      <table class="t kv"><tbody>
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
      <h3 style="margin-top:18px">Stavy</h3><div class="status-list">${Object.keys(STATUSES).map((s) => [s, posts.filter((p) => p.status === s).length]).filter(([, k]) => k).map(([s, k]) => `<span class="it">${statusBadge(s)}<b>${k}</b></span>`).join("") || `<span class="muted">—</span>`}</div></div>
  </div>
  <div class="card" style="margin-top:16px"><h3>${t("Harmonogram příspěvků")} (${posts.length})</h3>${timeline(posts, "Do plánu zatím nejsou přiřazeny žádné příspěvky.")}</div>`;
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
    if (!(await confirmDialog(t("Smazat mediaplán „{x}“? Příspěvky zůstanou zachovány.", { x: esc(pl.title) })))) return;
    await guarded(() => api.remove("media_plans", pl.id), "Mediaplán smazán");
    m.close(); location.hash = "#/plans"; refresh();
  });
}

// ---------------------------------------------------------------------
//  Projekty
// ---------------------------------------------------------------------
function viewProjects(v) {
  const projs = S.projects.filter((p) => S.clientId === "all" || p.client_id === S.clientId);
  v.innerHTML = `<div class="page-head"><h1>Projekty a zakázky</h1><div class="spacer"></div>${S.isAdmin ? `<button class="btn primary" id="newProj">${icon("plus", "sm")} Nový projekt</button>` : ""}</div>
  ${projs.length ? `<div class="grid grid-3">${projs.map((p) => {
    const c = S.clients.find((x) => x.id === p.client_id);
    const posts = S.posts.filter((x) => x.project_id === p.id);
    const plans = S.plans.filter((x) => x.project_id === p.id);
    return `<div class="card ${S.isAdmin ? "click" : ""}" data-proj="${p.id}">
      <div class="row"><h3 style="margin:0">${esc(p.name)}</h3><div class="spacer"></div><span class="badge pr-${p.status}">${PROJECT_STATUSES[p.status]}</span></div>
      <div class="small muted cl-inline">${clientAv(c, "xs")} ${esc(c?.name || "")}</div>
      ${p.description ? `<p class="small">${esc(p.description)}</p>` : ""}
      <div class="small" style="margin-top:8px">${fmtDate(p.start_date)} – ${fmtDate(p.end_date)} · ${fmtMoney(p.budget)}</div>
      <div class="small muted" style="margin-top:4px">${t("{a} mediaplánů · {b} příspěvků", { a: plans.length, b: posts.length })}</div>
      <div class="row" style="margin-top:10px"><button class="btn sm" data-open="${p.id}">Zobrazit obsah</button>
        ${canSeeWork() ? `<button class="btn sm" data-workof="${p.id}">${icon("work", "sm")} Výkazy</button>` : ""}
        ${S.isAdmin ? `<button class="btn sm" data-addwork="${p.id}">${icon("plus", "sm")} Vykázat práci</button>` : ""}</div></div>`;
  }).join("")}</div>` : `<div class="card empty"><div class="big">${icon("projects")}</div>Zatím žádné projekty.</div>`}`;
  $$("[data-open]", v).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const p = projectById(b.dataset.open); setScope(p.client_id, p.id); location.hash = "#/calendar"; }));
  $$("[data-workof]", v).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const p = projectById(b.dataset.workof); setScope(p.client_id, p.id); location.hash = "#/work"; }));
  $$("[data-addwork]", v).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); workModal(null, { project_id: b.dataset.addwork }); }));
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
      <label class="field">Hodinová sazba (Kč/h)<input type="number" name="hourly_rate" min="0" step="10" value="${d.hourly_rate ?? ""}" placeholder="${esc(t("jako u klienta"))}"></label>
      <label class="field full">Popis<textarea name="description" rows="3">${esc(d.description || "")}</textarea></label></form>`,
    footer: `${isNew ? "" : `<button class="btn danger" id="delProj">Smazat</button>`}<div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn primary" form="projForm">Uložit</button>`,
  });
  $("#projForm", m.el).onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const row = { name: fd.get("name"), client_id: fd.get("client_id"), status: fd.get("status"), start_date: fd.get("start_date") || null, end_date: fd.get("end_date") || null, budget: fd.get("budget") ? Number(fd.get("budget")) : null, hourly_rate: fd.get("hourly_rate") ? Number(fd.get("hourly_rate")) : null, description: fd.get("description") };
    await guarded(() => (isNew ? api.insert("projects", row) : api.update("projects", p.id, row)), "Projekt uložen");
    m.close(); refresh();
  };
  $("#delProj", m.el) && ($("#delProj", m.el).onclick = async () => {
    if (!(await confirmDialog(t("Smazat projekt „{x}“ včetně všech jeho mediaplánů a příspěvků?", { x: esc(p.name) })))) return;
    await guarded(() => api.remove("projects", p.id), "Projekt smazán");
    if (S.projectId === p.id) setScope(S.clientId, "all");
    m.close(); refresh();
  });
}

// ---------------------------------------------------------------------
//  Výkazy práce
// ---------------------------------------------------------------------
const PERIODS = { this: "Tento měsíc", last: "Minulý měsíc", year: "Letošní rok", lastyear: "Loňský rok", custom: "Vlastní období" };
function periodRange(preset) {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth();
  const r = (a, b) => ({ from: dayKey(a), to: dayKey(b) });
  if (preset === "last") return r(new Date(y, m - 1, 1), new Date(y, m, 0));
  if (preset === "year") return r(new Date(y, 0, 1), new Date(y, 11, 31));
  if (preset === "lastyear") return r(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31));
  return r(new Date(y, m, 1), new Date(y, m + 1, 0));
}
const fmtHours = (h) => Number(h || 0).toLocaleString(LOCALE, { maximumFractionDigits: 2 }) + " h";
const entryAmount = (e) => (e.rate === null || e.rate === undefined || e.rate === "" ? null : Math.round(Number(e.hours) * Number(e.rate) * 100) / 100);
const sumWork = (list) => ({ hours: list.reduce((a, e) => a + Number(e.hours || 0), 0), amount: list.reduce((a, e) => a + (entryAmount(e) || 0), 0) });
const rateOrNull = (r) => (r === "" || r === null || r === undefined ? null : Number(r));
// Obecný projekt klienta pro příspěvky bez konkrétní kampaně
const GENERAL_PROJECT = "Obecné příspěvky";
async function generalProject(clientId) {
  const ex = S.projects.find((p) => p.client_id === clientId && p.name === GENERAL_PROJECT);
  if (ex) return ex.id;
  const p = await api.insert("projects", { client_id: clientId, name: GENERAL_PROJECT, status: "active", description: t("Příspěvky, které nepatří ke konkrétní kampani.") });
  S.projects.push(p);
  return p.id;
}
async function defaultRate(projectId) {
  const p = projectById(projectId), c = S.clients.find((x) => x.id === p?.client_id);
  if (p?.hourly_rate != null) return p.hourly_rate;
  if (c?.hourly_rate != null) return c.hourly_rate;
  if (S.defaultRate === undefined) S.defaultRate = (await api.getSettings().catch(() => ({}))).default_hourly_rate || "";
  return S.defaultRate;
}
// Štítky u záznamu: navázaný příspěvek a odsouhlasení klientem
function workMeta(e) {
  const post = e.post_id && S.posts.find((p) => p.id === e.post_id);
  const parts = [];
  if (post) parts.push(`<span class="small muted">${icon("posts", "sm")} ${esc(post.title)}</span>`);
  if (e.post_id) parts.push(e.approved_at ? `<span class="badge st-approved" title="${esc(fmtDT(e.approved_at))}">${t("Odsouhlaseno klientem")}</span>` : `<span class="badge st-review">${t("Čeká na odsouhlasení")}</span>`);
  return parts.length ? `<div class="work-meta">${parts.join(" ")}</div>` : "";
}
// Výkaz u příspěvku (seznam záznamů a součet)
function postWorkHTML(list, admin) {
  if (!list.length) return `<div class="small muted">${t("K příspěvku zatím není vykázaná práce.")}</div>`;
  const tot = sumWork(list);
  return `<div class="post-work">${list.map((e) => `<div class="pw-row ${admin ? "click" : ""}" data-pw="${e.id}">
      <div class="pw-main"><div>${esc(e.description)}</div><div class="small muted">${fmtDate(e.work_date)} · ${fmtHours(e.hours)}${e.rate != null && e.rate !== "" ? ` × ${fmtMoney(e.rate)}` : ""}</div></div>
      <div class="pw-side"><b>${entryAmount(e) != null ? fmtMoney(entryAmount(e)) : "—"}</b>${e.approved_at ? `<span class="badge st-approved">${t("Odsouhlaseno")}</span>` : `<span class="badge st-review">${t("Neodsouhlaseno")}</span>`}</div></div>`).join("")}
    <div class="pw-total"><span>${t("Celkem")}</span><b>${fmtHours(tot.hours)} · ${fmtMoney(Math.round(tot.amount))}</b></div></div>`;
}
async function loadWork() { S.work = await api.list("work_entries", { order: ["work_date"] }); }
// Záznamy ve zvoleném období a rozsahu (klient / projekt nahoře), seskupené klient -> projekt
function workGroups() {
  const projIds = new Set(scopedProjects().map((p) => p.id));
  const list = S.work.filter((e) => projIds.has(e.project_id) && e.work_date >= S.wp.from && e.work_date <= S.wp.to)
    .sort((a, b) => (a.work_date < b.work_date ? -1 : a.work_date > b.work_date ? 1 : (a.created_at || "") < (b.created_at || "") ? -1 : 1));
  const out = [];
  for (const c of S.clients) {
    const projects = S.projects.filter((p) => p.client_id === c.id && projIds.has(p.id))
      .map((p) => ({ project: p, entries: list.filter((e) => e.project_id === p.id) })).filter((g) => g.entries.length);
    if (projects.length) out.push({ client: c, projects });
  }
  return { list, out };
}

async function viewWork(v) {
  if (!S.wp) S.wp = { preset: "this", ...periodRange("this") };
  v.innerHTML = `<div class="page-head"><h1>Výkazy práce</h1><div class="spacer"></div>
      ${S.isAdmin ? `<button class="btn primary" id="newWork">${icon("plus", "sm")} Vykázat práci</button>` : ""}</div>
    <div class="card" style="margin-bottom:16px">
      <div class="row filters work-filters">
        <select class="inline" id="wpPreset" aria-label="Období">${options(PERIODS, S.wp.preset)}</select>
        <label class="wp-date"><span>Od</span><input type="date" id="wpFrom" value="${S.wp.from}"></label>
        <label class="wp-date"><span>Do</span><input type="date" id="wpTo" value="${S.wp.to}"></label>
      </div>
      <div class="work-sum" id="workSum"></div>
    </div>
    <div id="workList"><div class="empty">Načítám…</div></div>`;
  const draw = () => {
    const { list, out } = workGroups();
    const tot = sumWork(list);
    $("#workSum").innerHTML = `<div><span class="muted small">Odpracováno</span><b>${fmtHours(tot.hours)}</b></div><div><span class="muted small">K fakturaci</span><b>${fmtMoney(Math.round(tot.amount))}</b></div><div><span class="muted small">Záznamů</span><b>${list.length}</b></div>`;
    $("#workList").innerHTML = out.length ? out.map(({ client: c, projects }) => {
      const ct = sumWork(projects.flatMap((g) => g.entries));
      return `<div class="card work-client">
        <div class="row work-client-h"><h3 style="margin:0" class="cl-inline">${clientAv(c, "sm")} ${esc(c.name)}</h3><div class="spacer"></div>
          <span class="small muted">${fmtHours(ct.hours)} · <b class="nowrap">${fmtMoney(Math.round(ct.amount))}</b></span>
          <button class="btn" data-export="${c.id}">${icon("download", "sm")} Export do Excelu</button></div>
        ${projects.map((g) => { const pt = sumWork(g.entries); return `<div class="work-proj">
          <div class="row work-proj-h"><b>${esc(g.project.name)}</b><div class="spacer"></div><span class="small muted">${fmtHours(pt.hours)} · ${fmtMoney(Math.round(pt.amount))}</span></div>
          <table class="t work"><thead><tr><th>Datum</th><th>Popis práce</th><th class="num">Hodiny</th><th class="num">Sazba</th><th class="num">Částka</th></tr></thead><tbody>
          ${g.entries.map((e) => `<tr class="${S.isAdmin ? "click" : ""}" data-work="${e.id}"><td class="w-date">${fmtDate(e.work_date)}</td><td class="w-desc">${esc(e.description).replace(/\n/g, "<br>")}${workMeta(e)}</td>
            <td class="num w-h">${fmtHours(e.hours)}</td><td class="num w-rate muted">${e.rate != null && e.rate !== "" ? fmtMoney(e.rate) : "—"}</td><td class="num w-amt">${entryAmount(e) != null ? fmtMoney(entryAmount(e)) : "—"}</td></tr>`).join("")}
          </tbody></table></div>`; }).join("")}
      </div>`;
    }).join("") : `<div class="card empty"><div class="big">${icon("work")}</div>V tomto období není vykázaná žádná práce.${S.isAdmin ? `<div style="margin-top:12px"><button class="btn primary" id="emptyAdd">${icon("plus", "sm")} Vykázat práci</button></div>` : ""}</div>`;
    if (S.isAdmin) $$("[data-work]", v).forEach((el) => (el.onclick = () => workModal(S.work.find((x) => x.id === el.dataset.work))));
    $("#emptyAdd") && ($("#emptyAdd").onclick = () => workModal(null));
    $$("[data-export]", v).forEach((b) => (b.onclick = () => exportWork(b.dataset.export, b)));
  };
  $("#wpPreset").onchange = (e) => {
    S.wp.preset = e.target.value;
    if (S.wp.preset !== "custom") Object.assign(S.wp, periodRange(S.wp.preset));
    $("#wpFrom").value = S.wp.from; $("#wpTo").value = S.wp.to; draw();
  };
  const onDate = () => {
    const f = $("#wpFrom").value, to = $("#wpTo").value;
    if (!f || !to) return;
    Object.assign(S.wp, { preset: "custom", from: f <= to ? f : to, to: f <= to ? to : f });
    $("#wpPreset").value = "custom"; draw();
  };
  $("#wpFrom").onchange = onDate; $("#wpTo").onchange = onDate;
  $("#newWork") && ($("#newWork").onclick = () => workModal(null));
  try { await loadWork(); } catch (e) { $("#workList").innerHTML = `<div class="card empty">${esc(t("Výkazy se nepodařilo načíst: ") + e.message)}</div>`; return; }
  draw();
}

async function exportWork(clientId, btn) {
  const { out } = workGroups();
  const grp = out.find((x) => x.client.id === clientId);
  if (!grp) return toast("V tomto období není vykázaná žádná práce.", "err");
  btn && (btn.disabled = true);
  try {
    const provider = await api.getSettings().catch(() => ({}));
    await guarded(() => downloadWorkReport({ client: grp.client, provider, from: S.wp.from, to: S.wp.to, groups: grp.projects }), "Výkaz byl stažen");
  } finally { btn && (btn.disabled = false); }
}

async function workModal(entry, preset = {}) {
  const projs = S.projects.filter((p) => S.clientId === "all" || p.client_id === S.clientId || p.id === (entry?.project_id || preset.project_id));
  if (!projs.length) return toast("Nejprve vytvořte projekt.", "err");
  const isNew = !entry;
  const pid = entry?.project_id || preset.project_id || (S.projectId !== "all" ? S.projectId : projs[0].id);
  const d = entry || { project_id: pid, post_id: preset.post_id || null, work_date: preset.work_date || dayKey(new Date()), hours: "", rate: await defaultRate(pid), description: preset.description || "" };
  const postOptions = (projId, sel) => `<option value="">— ${t("bez příspěvku")} —</option>` + S.posts.filter((p) => p.project_id === projId)
    .sort((a, b) => ((b.scheduled_at || "") > (a.scheduled_at || "") ? 1 : -1))
    .map((p) => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(p.title)}${p.scheduled_at ? " · " + fmtDate(p.scheduled_at) : ""}</option>`).join("");
  const m = openModal({
    title: isNew ? "Vykázat práci" : "Upravit záznam",
    body: `<form id="workForm" class="form-grid">
      <label class="field full">Projekt<select name="project_id">${projs.map((p) => `<option value="${p.id}" ${p.id === d.project_id ? "selected" : ""}>${esc(S.clients.find((c) => c.id === p.client_id)?.name || "")} – ${esc(p.name)}</option>`).join("")}</select></label>
      <label class="field">Datum<input type="date" name="work_date" required value="${d.work_date}"></label>
      <label class="field">Hodiny<input type="number" name="hours" required min="0.25" step="0.25" inputmode="decimal" value="${d.hours}" placeholder="1,5"></label>
      <label class="field full">Popis práce<textarea name="description" rows="3" required placeholder="${esc(t("Co jste dělala, např. příprava grafiky k příspěvkům"))}">${esc(d.description)}</textarea></label>
      <label class="field">Sazba (Kč/h)<span class="hint">Prázdné = bez ocenění</span><input type="number" name="rate" min="0" step="10" value="${d.rate ?? ""}"></label>
      <div class="field"><span>Částka</span><b id="workAmt" class="work-amt">—</b></div>
      <label class="field full">Příspěvek<span class="hint">Výkaz navázaný na příspěvek může klient odsouhlasit spolu s příspěvkem.</span><select name="post_id">${postOptions(d.project_id, d.post_id)}</select></label>
      ${entry?.approved_at ? `<div class="full small"><span class="badge st-approved">${t("Odsouhlaseno klientem")}</span> ${esc(entry.approved_by_name || "")} · ${fmtDT(entry.approved_at)}<div class="muted" style="margin-top:4px">${t("Změnou hodin, sazby nebo popisu se odsouhlasení zruší.")}</div></div>` : ""}</form>`,
    footer: `${isNew ? "" : `<button class="btn danger" id="delWork">Smazat</button>`}<div class="spacer"></div><button class="btn" data-close>Zrušit</button>
      ${isNew ? `<button class="btn" id="saveMore">Uložit a další</button>` : ""}<button class="btn primary" form="workForm">Uložit</button>`,
  });
  const f = $("#workForm", m.el);
  let rateTouched = !isNew;
  const calc = () => { const h = Number(f.hours.value), r = f.rate.value; $("#workAmt", m.el).textContent = h && r !== "" ? fmtMoney(Math.round(h * Number(r) * 100) / 100) : "—"; };
  f.hours.oninput = calc;
  f.rate.oninput = () => { rateTouched = true; calc(); };
  f.project_id.onchange = async () => {
    f.post_id.innerHTML = postOptions(f.project_id.value, null);
    if (!rateTouched) { f.rate.value = (await defaultRate(f.project_id.value)) ?? ""; calc(); }
  };
  calc();
  const save = async (more) => {
    if (!f.reportValidity()) return;
    const row = { project_id: f.project_id.value, post_id: f.post_id.value || null, work_date: f.work_date.value, hours: Number(f.hours.value), rate: f.rate.value === "" ? null : Number(f.rate.value), description: f.description.value.trim() };
    if (entry?.approved_at && (Number(entry.hours) !== row.hours || (entry.rate == null ? null : Number(entry.rate)) !== row.rate || entry.description !== row.description || entry.post_id !== row.post_id)) Object.assign(row, { approved_at: null, approved_by_name: null });
    await guarded(() => (isNew ? api.insert("work_entries", row) : api.update("work_entries", entry.id, row)), "Práce vykázána");
    await loadWork().catch(() => {});
    if (location.hash.startsWith("#/work") || location.hash.startsWith("#/dashboard") || !location.hash) route();
    preset.onSaved?.();
    if (more) { f.description.value = ""; f.hours.value = ""; calc(); f.hours.focus(); } else m.close();
  };
  f.onsubmit = (e) => { e.preventDefault(); save(false); };
  $("#saveMore", m.el) && ($("#saveMore", m.el).onclick = () => save(true));
  $("#delWork", m.el) && ($("#delWork", m.el).onclick = async () => {
    if (!(await confirmDialog("Smazat tento záznam práce?"))) return;
    await guarded(() => api.remove("work_entries", entry.id), "Záznam smazán");
    m.close(); await loadWork().catch(() => {}); route(); preset.onSaved?.();
  });
}

// ---------------------------------------------------------------------
//  Klienti (admin)
// ---------------------------------------------------------------------
function viewClients(v) {
  v.innerHTML = `<div class="page-head"><h1>Klienti</h1><div class="spacer"></div><button class="btn primary" id="newClient">${icon("plus", "sm")} Nový klient</button></div>
  <div class="card table-wrap">${S.clients.length ? `<table class="t cards clients"><thead><tr><th>Klient</th><th>Kontakt</th><th>E-maily pro notifikace</th><th>Projekty</th><th>Přístupy</th><th></th></tr></thead><tbody>
    ${S.clients.map((c) => `<tr class="click" data-client="${c.id}">
      <td class="c-main"><div class="cl-inline">${clientAv(c, "md")}<div style="min-width:0"><b>${esc(c.name)}</b><div class="small muted">${esc(c.company || "")}</div></div></div></td>
      <td data-label="Kontakt"><div>${esc(c.contact_person || "") || `<span class="muted">—</span>`}<div class="small muted">${esc(c.phone || "")}</div></div></td>
      <td class="small" data-label="Notifikace"><div style="overflow-wrap:anywhere">${(c.notification_emails || []).map(esc).join("<br>") || `<span class="muted">—</span>`}</div></td>
      <td data-label="Projekty">${S.projects.filter((p) => p.client_id === c.id).length}</td>
      <td data-label="Přístupy">${S.profiles.filter((p) => p.client_id === c.id).length}</td>
      <td class="c-act"><button class="btn sm" data-newpost="${c.id}">${icon("plus", "sm")} Nový příspěvek</button></td></tr>`).join("")}</tbody></table>`
    : `<div class="empty"><div class="big">${icon("clients")}</div>Zatím žádní klienti.</div>`}</div>`;
  $$("[data-client]", v).forEach((el) => (el.onclick = () => clientModal(S.clients.find((c) => c.id === el.dataset.client))));
  $$("[data-newpost]", v).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); postModal(null, { client_id: b.dataset.newpost }); }));
  $("#newClient").onclick = () => clientModal(null);
}
function clientModal(c) {
  const isNew = !c;
  const d = c ? { ...c, notification_emails: [...(c.notification_emails || [])] } : { id: uid(), name: "", color: "#6366f1", logo_path: null, notification_emails: [], notify_new_post: true, notify_reminder: true, notify_status_change: true };
  const logoUploads = []; let saved = false;
  const users = isNew ? [] : S.profiles.filter((p) => p.client_id === c.id);
  const m = openModal({
    wide: true, title: isNew ? "Nový klient" : esc(c.name),
    body: `<div class="grid grid-2" style="align-items:start">
      <form id="clientForm" class="form-grid">
        <h3 class="full" style="margin:0">Základní údaje</h3>
        <div class="full logo-field"><div id="logoPrev"></div>
          <div class="logo-actions"><div class="section-label" style="margin:0">Logo / profilová fotka</div>
            <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn sm" id="logoBtn">${icon("upload", "sm")} Nahrát obrázek</button><button type="button" class="btn sm" id="logoGen">Vytvořit z iniciál</button><button type="button" class="btn sm ghost" id="logoRm">Odebrat</button></div>
            <span class="hint">Zobrazí se u klienta v portálu a v náhledu příspěvků. Obrázek se sám zmenší na čtverec.</span></div>
          <input type="file" id="logoIn" accept="image/*" hidden></div>
        <label class="field full">Název klienta<input name="name" required value="${esc(d.name)}"></label>
        <label class="field">Firma<input name="company" value="${esc(d.company || "")}"></label>
        <label class="field">Kontaktní osoba<input name="contact_person" value="${esc(d.contact_person || "")}"></label>
        <label class="field">Telefon<input name="phone" value="${esc(d.phone || "")}"></label>
        <label class="field">Barva v kalendáři<input type="color" name="color" value="${esc(d.color || "#6366f1")}"></label>
        <label class="field full">Poznámky<textarea name="notes" rows="2">${esc(d.notes || "")}</textarea></label>
        <h3 class="full" style="margin:8px 0 0">${icon("bell", "sm")} E-mailové notifikace klienta</h3>
        <div class="field full"><span class="hint">Na tyto adresy budou chodit upozornění pro klienta.</span>
          <div class="tags" id="emailTags"></div>
          <div class="row" style="margin-top:6px"><input type="email" id="emailIn" placeholder="email@klienta.cz" style="flex:1"><button type="button" class="btn" id="emailAdd">Přidat</button></div></div>
        <label class="check full"><input type="checkbox" name="notify_new_post" ${d.notify_new_post ? "checked" : ""}> Nový příspěvek ke schválení</label>
        <label class="check full"><input type="checkbox" name="notify_status_change" ${d.notify_status_change ? "checked" : ""}> Změna stavu příspěvku a nové komentáře</label>
        <label class="check full"><input type="checkbox" name="notify_reminder" ${d.notify_reminder ? "checked" : ""}> Připomínka před publikací</label>
        <h3 class="full" style="margin:8px 0 0">${icon("work", "sm")} Fakturace a výkaz práce</h3>
        <span class="hint full" style="margin-top:-8px">Tyto údaje se objeví v hlavičce výkazu práce v Excelu.</span>
        <label class="field">IČO<input name="ico" value="${esc(d.ico || "")}"></label>
        <label class="field">DIČ<input name="dic" value="${esc(d.dic || "")}"></label>
        <label class="field full">Fakturační adresa<textarea name="billing_address" rows="2" placeholder="${esc(t("Ulice a číslo, PSČ a město"))}">${esc(d.billing_address || "")}</textarea></label>
        <label class="field">Fakturační e-mail<input type="email" name="billing_email" value="${esc(d.billing_email || "")}"></label>
        <label class="field">Hodinová sazba (Kč/h)<input type="number" name="hourly_rate" min="0" step="10" value="${d.hourly_rate ?? ""}"></label>
        <label class="field">Jazyk výkazu<select name="report_lang">${[["cs", "Čeština"], ["de", "Deutsch"]].map(([k, l]) => `<option value="${k}" ${(d.report_lang || "cs") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field full">Poznámka pod výkazem<span class="hint">Např. splatnost nebo číslo objednávky.</span><textarea name="report_note" rows="2">${esc(d.report_note || "")}</textarea></label>
        <label class="check full"><input type="checkbox" name="show_work_reports" ${d.show_work_reports ? "checked" : ""}> Klient vidí své výkazy práce v portálu</label>
      </form>
      <div>
        <h3>${icon("key", "sm")} Přístupy do portálu</h3>
        ${isNew ? `<p class="muted">Přihlašovací účty můžete vytvořit po uložení klienta.</p>` : `
          <div id="userList">${users.map((u) => `<div class="user-row"><div style="min-width:0"><b>${esc(u.full_name || "")}</b><div class="small muted">${esc(u.email || "")}</div></div><div class="spacer"></div>
            <button class="btn sm" data-pw="${u.id}">Nové heslo</button><button class="btn sm danger" data-deluser="${u.id}">Odebrat</button></div>`).join("") || `<p class="muted small">Klient zatím nemá žádný přístup.</p>`}</div>
          <form id="userForm" class="grid" style="margin-top:14px;gap:10px">
            <b class="small">Vytvořit přístup</b>
            <input name="full_name" placeholder="Jméno a příjmení" required>
            <input type="email" name="email" placeholder="Přihlašovací e-mail" required>
            <input type="text" name="password" placeholder="Heslo (min. 8 znaků)" minlength="8" required autocomplete="off">
            <label class="check small"><input type="checkbox" name="addNotify" checked> Přidat e-mail i do notifikací</label>
            <button class="btn">${icon("plus", "sm")} Vytvořit účet</button>
            <span class="small muted">Přihlašovací údaje předejte klientovi. Heslo si může sám změnit po přihlášení.</span>
          </form>`}
      </div></div>`,
    footer: `${isNew ? "" : `<button class="btn danger" id="delClient">Smazat klienta</button><button class="btn" id="clientPost">${icon("plus", "sm")} Nový příspěvek</button>`}<div class="spacer"></div><button class="btn" data-close>Zrušit</button><button class="btn primary" form="clientForm">Uložit</button>`,
    onClose: () => { if (!saved) logoUploads.filter((x) => x !== c?.logo_path).forEach((x) => api.removeMedia(x)); },
  });
  const cf = $("#clientForm", m.el);
  const drawLogo = () => {
    $("#logoPrev", m.el).innerHTML = clientAv({ ...d, name: cf.elements.name.value || d.name, color: cf.elements.color.value }, "xl");
    $("#logoRm", m.el).hidden = !d.logo_path;
    hydrateMedia($("#logoPrev", m.el));
  };
  const setLogo = async (blob, name) => {
    const meta = await guarded(() => api.upload(d.id, "logo", new File([blob], name, { type: blob.type })));
    logoUploads.push(meta.path); d.logo_path = meta.path; drawLogo();
  };
  $("#logoBtn", m.el).onclick = () => $("#logoIn", m.el).click();
  $("#logoIn", m.el).onchange = async (e) => {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Vyberte prosím obrázek (JPG, PNG…).", "err");
    let blob;
    try { blob = await squareImage(file); } catch { return toast("Obrázek se nepodařilo načíst. Zkuste JPG nebo PNG.", "err"); }
    await setLogo(blob, blob.type === "image/png" ? "logo.png" : "logo.jpg");
  };
  $("#logoGen", m.el).onclick = async () => {
    const name = cf.elements.name.value.trim();
    if (!name) return toast("Nejprve vyplňte název klienta.", "err");
    await setLogo(await initialsImage(name, cf.elements.color.value), "logo.png");
  };
  $("#logoRm", m.el).onclick = () => { d.logo_path = null; drawLogo(); };
  cf.elements.color.addEventListener("input", drawLogo);
  cf.elements.name.addEventListener("input", () => { if (!d.logo_path) drawLogo(); });
  drawLogo();
  $("#clientPost", m.el) && ($("#clientPost", m.el).onclick = () => { m.close(); postModal(null, { client_id: c.id }); });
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
    const row = { name: fd.get("name"), company: fd.get("company"), contact_person: fd.get("contact_person"), phone: fd.get("phone"), color: fd.get("color"), notes: fd.get("notes"), notification_emails: d.notification_emails, notify_new_post: !!fd.get("notify_new_post"), notify_status_change: !!fd.get("notify_status_change"), notify_reminder: !!fd.get("notify_reminder"),
      ico: fd.get("ico").trim(), dic: fd.get("dic").trim(), billing_address: fd.get("billing_address").trim(), billing_email: fd.get("billing_email").trim(), hourly_rate: fd.get("hourly_rate") ? Number(fd.get("hourly_rate")) : null, report_lang: fd.get("report_lang"), report_note: fd.get("report_note").trim(), show_work_reports: !!fd.get("show_work_reports") };
    // logo_path posíláme jen když se používá (funguje i před spuštěním SQL doplnění)
    if (d.logo_path || (c && "logo_path" in c)) row.logo_path = d.logo_path || null;
    const r = await guarded(() => (isNew ? api.insert("clients", { id: d.id, ...row }) : api.update("clients", c.id, row)), "Klient uložen");
    saved = true;
    // nepoužité nahrané obrázky a původní logo po výměně smazat z úložiště
    [...logoUploads, c?.logo_path].filter((x) => x && x !== d.logo_path).forEach((x) => api.removeMedia(x));
    m.close(); await refresh();
    if (isNew) clientModal(S.clients.find((x) => x.id === r.id));
  };
  if (!isNew) {
    $("#delClient", m.el).onclick = async () => {
      if (!(await confirmDialog(t("Smazat klienta „{x}“ včetně všech projektů, mediaplánů a příspěvků? Tuto akci nelze vrátit.", { x: esc(c.name) })))) return;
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
      openModal({ title: "Nové heslo", body: `<p>Nové heslo pro uživatele bylo nastaveno. Předejte ho klientovi:</p><p class="pw-box">${esc(pw)}</p>`, footer: `<div class="spacer"></div><button class="btn primary" data-close>Hotovo</button>` });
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
function appearanceCard() {
  const th = getTheme();
  return `<div class="card"><h3>${icon("sun", "sm")} Vzhled a jazyk</h3>
    <div class="pref"><div class="pref-l">Vzhled<div class="small muted">Platí pro toto zařízení.</div></div>
      <div class="seg" id="themeSeg">${[["light", "Světlý"], ["dark", "Tmavý"], ["auto", "Podle zařízení"]].map(([k, l]) => `<button type="button" class="btn ${th === k ? "on" : ""}" data-theme-set="${k}">${l}</button>`).join("")}</div></div>
    <div class="pref"><div class="pref-l">Jazyk / Sprache</div>
      <div class="seg">${langButtons()}</div></div></div>`;
}
const langButtons = (short) => [["cs", short ? "CZ" : "Čeština"], ["de", short ? "DE" : "Deutsch"]].map(([k, l]) => `<button type="button" class="btn ${LANG === k ? "on" : ""}" data-lang-set="${k}" translate="no">${l}</button>`).join("");
function bindAppearance(root) {
  $$("[data-theme-set]", root).forEach((b) => (b.onclick = () => {
    setTheme(b.dataset.themeSet);
    $$("[data-theme-set]", root).forEach((x) => x.classList.toggle("on", x === b));
  }));
  $$("[data-lang-set]", root).forEach((b) => (b.onclick = () => { if (b.dataset.langSet !== LANG) { setLang(b.dataset.langSet); location.reload(); } }));
}

async function viewSettings(v) {
  if (!S.isAdmin) {
    const c = S.clients.find((x) => x.id === S.profile.client_id);
    v.innerHTML = `<div class="page-head"><h1>Nastavení</h1></div><div class="grid grid-2">
      <div class="card"><h3>Můj účet</h3><p><b>${esc(S.profile.full_name || "")}</b><br><span class="muted">${esc(S.profile.email || "")}</span></p><button class="btn" id="pw">Změnit heslo</button></div>
      <div class="card"><h3>${icon("bell", "sm")} Notifikace</h3><p class="small muted">Upozornění chodí na tyto adresy. Pro změnu kontaktujte svou správkyni sociálních sítí.</p>
        <div class="tags">${(c?.notification_emails || []).map((e) => `<span class="tag">${esc(e)}</span>`).join("") || "—"}</div>
        <ul class="small" style="margin-top:12px;padding-left:18px">
          <li>Nový příspěvek ke schválení: <b>${c?.notify_new_post ? "zapnuto" : "vypnuto"}</b></li>
          <li>Změna stavu a komentáře: <b>${c?.notify_status_change ? "zapnuto" : "vypnuto"}</b></li>
          <li>Připomínka před publikací: <b>${c?.notify_reminder ? "zapnuto" : "vypnuto"}</b></li></ul></div>
      ${appearanceCard()}</div>`;
    $("#pw").onclick = () => passwordModal();
    bindAppearance(v);
    return;
  }
  const [st, log] = await Promise.all([api.getSettings(), api.notificationLog().catch(() => [])]);
  v.innerHTML = `<div class="page-head"><h1>Nastavení</h1></div>
  <div class="grid grid-2" style="align-items:start">
    <form class="card form-grid" id="setForm">
      <h3 class="full">${icon("bell", "sm")} Notifikace administrátora</h3>
      <label class="field full">Váš e-mail pro notifikace<span class="hint">Sem chodí schválení a komentáře od klientů a připomínky publikací.</span><input type="email" name="admin_notification_email" value="${esc(st.admin_notification_email || "")}" placeholder="vas.email@gmail.com"></label>
      <label class="field">Jméno odesílatele<input name="sender_name" value="${esc(st.sender_name || "")}"></label>
      <label class="field">Připomínka před publikací (hodin)<input type="number" min="1" max="168" name="reminder_hours" value="${esc(st.reminder_hours || "24")}"></label>
      <div class="full"><button class="btn primary">Uložit nastavení</button></div>
    </form>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>Můj účet</h3><p><b>${esc(S.profile.full_name || "")}</b><br><span class="muted">${esc(S.profile.email || "")}</span></p><button class="btn" id="pw">Změnit heslo</button></div>
      ${appearanceCard()}
    </div>
  </div>
  <form class="card form-grid" id="provForm" style="margin-top:16px">
    <h3 class="full" style="margin-bottom:0">${icon("work", "sm")} Moje fakturační údaje</h3>
    <span class="hint full" style="margin-top:-6px">Objeví se v hlavičce každého výkazu práce jako dodavatel.</span>
    <label class="field">Jméno / firma<input name="provider_name" value="${esc(st.provider_name || "")}"></label>
    <label class="field">E-mail<input type="email" name="provider_email" value="${esc(st.provider_email || "")}"></label>
    <label class="field">IČO<input name="provider_ico" value="${esc(st.provider_ico || "")}"></label>
    <label class="field">DIČ<input name="provider_dic" value="${esc(st.provider_dic || "")}"></label>
    <label class="field full">Adresa<textarea name="provider_address" rows="2" placeholder="${esc(t("Ulice a číslo, PSČ a město"))}">${esc(st.provider_address || "")}</textarea></label>
    <label class="field">Telefon<input name="provider_phone" value="${esc(st.provider_phone || "")}"></label>
    <label class="field">Web<input name="provider_web" value="${esc(st.provider_web || "")}"></label>
    <label class="field">Bankovní účet<input name="provider_bank" value="${esc(st.provider_bank || "")}" placeholder="123456789/0100"></label>
    <label class="field">Výchozí hodinová sazba (Kč/h)<input type="number" min="0" step="10" name="default_hourly_rate" value="${esc(st.default_hourly_rate || "")}"></label>
    <label class="field full">Poznámka pod výkazem<span class="hint">Např. „Nejsem plátce DPH.“ – platí pro všechny klienty.</span><textarea name="provider_vat_note" rows="2">${esc(st.provider_vat_note || "")}</textarea></label>
    <div class="full"><button class="btn primary">Uložit fakturační údaje</button></div>
  </form>
  <div style="margin-top:16px">${layoutCard()}</div>
  <div class="card" style="margin-top:16px"><h3>Historie odeslaných e-mailů</h3>
    ${log.length ? `<div class="table-wrap"><table class="t cards"><thead><tr><th>Čas</th><th>Typ</th><th>Příjemci</th><th>Výsledek</th></tr></thead><tbody>
    ${log.map((l) => `<tr><td class="small c-main">${fmtDT(l.created_at)}</td><td data-label="Typ">${esc({ new: "Ke schválení", status: "Změna stavu", "client-status": "Reakce klienta", comment: "Komentář", reminder: "Připomínka" }[l.kind] || l.kind)}</td><td class="small" data-label="Příjemci"><div style="overflow-wrap:anywhere">${(l.recipients || []).map(esc).join(", ")}</div></td><td data-label="Výsledek"><div>${l.ok ? `<span class="badge st-approved">Odesláno</span>` : `<span class="badge st-rejected">Chyba</span>`} <span class="small muted">${esc(l.error || "")}</span></div></td></tr>`).join("")}
    </tbody></table></div>` : `<div class="empty">Zatím nebyly odeslány žádné e-maily.</div>`}</div>`;
  $("#pw").onclick = () => passwordModal();
  bindAppearance(v);
  renderLayoutEditor(v);
  bindLayoutEditor(v);
  if (location.hash === "#/settings/layout") requestAnimationFrame(() => $("#layoutCard", v)?.scrollIntoView({ block: "start" }));
  $("#setForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await guarded(async () => { for (const k of ["admin_notification_email", "sender_name", "reminder_hours"]) await api.setSetting(k, String(fd.get(k)).trim()); }, "Nastavení uloženo");
  };
  $("#provForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await guarded(async () => { for (const [k, val] of fd.entries()) await api.setSetting(k, String(val).trim()); }, "Fakturační údaje uloženy");
    S.defaultRate = undefined;
  };
}

// ---------------------------------------------------------------------
//  Start
// ---------------------------------------------------------------------
async function boot() {
  let sess;
  try { sess = await api.session(); }
  catch (e) { toast(t("Nepodařilo se připojit k databázi: ") + e.message, "err"); }
  if (!sess) return renderLogin();
  if (!sess.profile) {
    $("#root").innerHTML = `<div class="login-wrap"><div class="login-card"><h2>Účet nemá profil</h2><p>Váš účet zatím není v portálu nastaven. Kontaktujte administrátora.</p><button class="btn" id="out">Odhlásit</button></div></div>`;
    $("#out").onclick = async () => { await api.signOut(); boot(); };
    return;
  }
  S.profile = sess.profile;
  S.isAdmin = sess.profile.role === "admin";
  try { await loadData(); } catch (e) { return toast(t("Chyba při načítání dat: ") + e.message, "err"); }
  renderShell();
  route();
}
startAutoTranslate();
initTooltips();
window.addEventListener("hashchange", route);
api.onAuth((ev) => { if (ev === "PASSWORD_RECOVERY") setTimeout(() => passwordModal("Nastavte si nové heslo"), 500); });
boot();
