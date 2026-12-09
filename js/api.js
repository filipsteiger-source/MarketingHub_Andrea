// =====================================================================
//  Datová vrstva: Supabase (ostrý provoz) nebo DEMO (localStorage)
// =====================================================================
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const sanitizeName = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);

// ---------------------------------------------------------------------
//  SUPABASE
// ---------------------------------------------------------------------
async function supabaseApi() {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true } });
  const urlCache = new Map();
  const chk = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  async function fn(name, body) {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); msg = j.error || msg; } catch { /* */ }
      throw new Error(msg);
    }
    return data;
  }

  return {
    mode: "supabase",
    async session() {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return null;
      const profile = chk(await sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle());
      return { user: session.user, profile };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "Nesprávný e-mail nebo heslo." : error.message);
    },
    async signOut() { await sb.auth.signOut(); },
    async changePassword(password) { chk(await sb.auth.updateUser({ password })); },
    async resetPassword(email) {
      chk(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
    },
    onAuth(cb) { sb.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY") cb(ev); }); },

    async list(table, { eq = {}, order } = {}) {
      let q = sb.from(table).select("*");
      for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
      if (order) q = q.order(order[0], { ascending: order[1] !== false, nullsFirst: false });
      return chk(await q);
    },
    async insert(table, row) { return chk(await sb.from(table).insert(row).select().single()); },
    async update(table, id, patch) { return chk(await sb.from(table).update(patch).eq("id", id).select().single()); },
    async remove(table, id) { chk(await sb.from(table).delete().eq("id", id)); },

    async getSettings() {
      const rows = chk(await sb.from("app_settings").select("*"));
      return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    },
    async setSetting(key, value) { chk(await sb.from("app_settings").upsert({ key, value })); },
    async getNote(postId) {
      const r = chk(await sb.from("post_notes").select("note").eq("post_id", postId).maybeSingle());
      return r?.note || "";
    },
    async setNote(postId, note) { chk(await sb.from("post_notes").upsert({ post_id: postId, note })); },
    async notificationLog() {
      return chk(await sb.from("notification_log").select("*").order("created_at", { ascending: false }).limit(50));
    },

    async upload(clientId, postId, file) {
      const path = `${clientId}/${postId}/${Date.now()}_${sanitizeName(file.name)}`;
      chk(await sb.storage.from("media").upload(path, file, { contentType: file.type, upsert: false }));
      return { path, name: file.name, type: file.type, size: file.size };
    },
    async mediaUrl(path) {
      const c = urlCache.get(path);
      if (c && c.exp > Date.now()) return c.url;
      const { data, error } = await sb.storage.from("media").createSignedUrl(path, 3600);
      if (error) return "";
      urlCache.set(path, { url: data.signedUrl, exp: Date.now() + 3500_000 });
      return data.signedUrl;
    },
    async removeMedia(path) { await sb.storage.from("media").remove([path]); },

    async notify(post_id, event) { return fn("notify", { type: "post", post_id, event }); },
    async reviewPost(p_post, p_status, p_comment, p_approve_work = false) { chk(await sb.rpc("client_review_post", { p_post, p_status, p_comment, p_approve_work })); },
    async approvePostWork(p_post) { return chk(await sb.rpc("client_approve_post_work", { p_post })); },
    async adminUsers(action, payload) { return fn("admin-users", { action, ...payload }); },
  };
}

// ---------------------------------------------------------------------
//  DEMO – data v localStorage, emulace oprávnění
// ---------------------------------------------------------------------
const DEMO_KEY = "mp-demo-db-v1";
const DEMO_SESSION = "mp-demo-session";

function svgImage(text, c1, c2, emoji) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><text x="300" y="290" font-size="150" text-anchor="middle">${emoji}</text><text x="300" y="420" font-family="Arial" font-weight="bold" font-size="40" fill="#fff" text-anchor="middle">${text}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function seed() {
  const now = new Date();
  const d = (dayOffset, h = 10, m = 0) => { const x = new Date(now); x.setDate(x.getDate() + dayOffset); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const iso = (dayOffset) => d(dayOffset).slice(0, 10);
  const clients = [
    { name: "Kavárna U Lípy", company: "U Lípy s.r.o.", contact_person: "Jana Malá", color: "#c2410c", emails: ["kavarna@example.com"] },
    { name: "Fitness Pulse", company: "Pulse Gym a.s.", contact_person: "Tomáš Rychlý", color: "#16a34a", emails: ["marketing@pulse.example.com"] },
    { name: "Steiger Consulting", company: "Steiger Consulting", contact_person: "Filip Steiger", color: "#4f46e5", emails: ["filip@example.com"] },
    { name: "Květinářství Rosa", company: "Rosa květiny", contact_person: "Petra Růžičková", color: "#db2777", emails: ["rosa@example.com"] },
    { name: "Autoservis Novák", company: "Novák Auto s.r.o.", contact_person: "Karel Novák", color: "#0891b2", emails: ["servis@novak.example.com"] },
  ].map((c) => ({
    id: uid(), name: c.name, company: c.company, contact_person: c.contact_person, phone: "", color: c.color,
    notification_emails: c.emails, notify_new_post: true, notify_reminder: true, notify_status_change: true,
    notes: "", archived: false, created_at: now.toISOString(),
  }));
  const projects = [], plans = [], posts = [], comments = [];
  const ideas = {
    0: [["Ranní káva s výhledem", "☕"], ["Nový podzimní dezert", "🍰"], ["Barista tipy", "🫘"], ["Víkendový brunch", "🥐"]],
    1: [["Výzva 30 dní", "💪"], ["Nové lekce jógy", "🧘"], ["Proměna členky", "🏆"], ["Black Friday členství", "🎁"]],
    2: [["Případová studie", "📈"], ["Tým představuje", "🤝"], ["Webinář o strategii", "🎤"], ["Tipy pro firmy", "💡"]],
    3: [["Vánoční věnce", "🎄"], ["Květina týdne", "🌷"], ["Svatební kytice", "💐"], ["Workshop aranžování", "✂️"]],
    4: [["Zimní pneu – akce", "🛞"], ["Kontrola před STK", "🔧"], ["Tip: nemrznoucí směs", "❄️"], ["Představení dílny", "🚗"]],
  };
  const nets = ["instagram", "facebook", "tiktok", "linkedin", "instagram", "facebook"];
  const formats = ["post", "reel", "story", "carousel", "video", "post"];
  const statuses = ["published", "published", "approved", "scheduled", "review", "draft", "idea"];
  clients.forEach((c, ci) => {
    const p = { id: uid(), client_id: c.id, name: ci === 2 ? "Budování značky 2026" : "Sociální sítě – zima", description: "Pravidelná správa sociálních sítí, obsahová strategie a reklamy.", status: "active", start_date: iso(-20), end_date: iso(70), budget: 15000 + ci * 5000, created_at: now.toISOString() };
    const p2 = { id: uid(), client_id: c.id, name: ci === 2 ? "Kampaň LinkedIn" : "Vánoční kampaň", description: "Sezónní kampaň s placenou podporou.", status: "planned", start_date: iso(5), end_date: iso(30), budget: 8000, created_at: now.toISOString() };
    projects.push(p, p2);
    const plan = { id: uid(), project_id: p.id, title: "Mediaplán " + new Date().toLocaleDateString("cs-CZ", { month: "long", year: "numeric" }), period_start: iso(-10), period_end: iso(25), goals: "Zvýšit dosah a zapojení o 20 %, 3 příspěvky týdně, 2 stories denně.", target_group: "Ženy a muži 25–45 let, okolí Prahy", channels: ci === 2 ? ["linkedin", "facebook"] : ["instagram", "facebook", "tiktok"], budget: 6000, kpi: "Dosah 25 000, engagement 4 %, 40 nových sledujících týdně", notes: "", created_at: now.toISOString() };
    const plan2 = { id: uid(), project_id: p2.id, title: "Mediaplán kampaně", period_start: iso(5), period_end: iso(30), goals: "Prodej a povědomí o akci.", target_group: "Stávající zákazníci", channels: ["instagram", "facebook"], budget: 8000, kpi: "200 konverzí", notes: "", created_at: now.toISOString() };
    plans.push(plan, plan2);
    for (let i = 0; i < 7; i++) {
      const idea = ideas[ci][i % 4];
      const off = -9 + i * 4 + ci;
      const st = off < 0 ? "published" : statuses[(i + ci) % statuses.length] === "published" ? "scheduled" : statuses[(i + ci) % statuses.length];
      const net = ci === 2 ? (i % 2 ? "linkedin" : "facebook") : nets[(i + ci) % nets.length];
      const post = {
        id: uid(), project_id: i < 5 ? p.id : p2.id, media_plan_id: i < 5 ? plan.id : plan2.id,
        title: idea[0] + (i >= 4 ? " II" : ""), network: net, networks: net === "instagram" && i % 2 === 0 ? ["instagram", "facebook"] : [net], format: formats[(i + ci) % formats.length],
        content: `${idea[1]} ${idea[0]}!\n\nPřipravili jsme pro vás něco nového. Přijďte se podívat a dejte nám vědět, co říkáte. 👇`,
        hashtags: "#" + c.name.toLowerCase().replace(/[^a-z]+/g, "") + " #novinka #praha",
        scheduled_at: d(off, 9 + (i % 4) * 3, i % 2 ? 30 : 0), status: st,
        media: [{ path: "demo:" + svgImage(idea[0], c.color, "#1e1b4b", idea[1]), name: "foto.svg", type: "image/svg+xml", size: 1000 }],
        estimate_hours: [1, 2, 1.5, 3][(i + ci) % 4], reminder_sent_at: null, created_by: null, created_at: now.toISOString(), updated_at: now.toISOString(),
      };
      posts.push(post);
      if (st === "review") comments.push({ id: uid(), post_id: post.id, author_id: "u-admin", author_name: "Administrátorka", body: "Prosím o kontrolu textu, díky!", created_at: now.toISOString() });
    }
  });
  // výkazy práce – pár záznamů za poslední 2 měsíce
  const work = [];
  const tasks = ["Příprava obsahového plánu", "Tvorba grafiky k příspěvkům", "Copywriting a korektury", "Správa reklam a vyhodnocení", "Komunikace s klientem, porada", "Focení produktů"];
  projects.forEach((p, pi) => {
    for (let i = 0; i < 6; i++) work.push({ id: uid(), project_id: p.id, work_date: iso(-3 - i * 7 - (pi % 3)), description: tasks[(i + pi) % tasks.length], hours: [1, 1.5, 2, 3, 0.5, 4][(i + pi) % 6], rate: 600, created_by: null, created_at: now.toISOString() });
  });
  // výkazy navázané na příspěvky (u publikovaných už odsouhlasené)
  posts.filter((p) => ["published", "review", "approved"].includes(p.status)).forEach((p, i) => work.push({
    id: uid(), project_id: p.project_id, post_id: p.id, work_date: p.scheduled_at.slice(0, 10), description: "Příprava příspěvku: " + p.title,
    hours: [1, 1.5, 2][i % 3], rate: 600, created_by: null, created_at: now.toISOString(),
    approved_at: p.status === "published" && i % 2 ? now.toISOString() : null, approved_by_name: p.status === "published" && i % 2 ? "Klient" : null,
  }));
  Object.assign(clients[2], { ico: "12345678", billing_address: "Vzorová 12\n110 00 Praha 1", billing_email: "faktury@steiger.example.com", hourly_rate: 600, report_lang: "cs", show_work_reports: true });
  Object.assign(clients[0], { ico: "87654321", dic: "CZ87654321", billing_address: "Lipová 5\n602 00 Brno", hourly_rate: 600, report_lang: "cs" });
  const profiles = [
    { id: "u-admin", full_name: "Administrátorka (demo)", email: "admin@demo.cz", role: "admin", client_id: null, created_at: now.toISOString() },
    { id: "u-client", full_name: "Filip Steiger (demo)", email: "klient@demo.cz", role: "client", client_id: clients[2].id, created_at: now.toISOString() },
  ];
  return {
    clients, projects, media_plans: plans, posts, post_comments: comments, profiles, work_entries: work,
    passwords: { "admin@demo.cz": "demo1234", "klient@demo.cz": "demo1234" },
    app_settings: { admin_notification_email: "admin@demo.cz", sender_name: "Marketingový portál", reminder_hours: "24", provider_name: "Andrea Steigerová", provider_email: "an.steigerova@gmail.com", provider_web: "kreativnymarketecka.cz", default_hourly_rate: "600" },
    post_notes: {}, notification_log: [],
  };
}

function demoApi() {
  let db = JSON.parse(localStorage.getItem(DEMO_KEY) || "null") || seed();
  db.work_entries ||= []; // starší uložená demo data
  const blobs = new Map(); // velké soubory jen v paměti
  const save = () => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); } catch (e) { console.warn("Demo: úložiště je plné", e); } };
  save();
  const me = () => db.profiles.find((p) => p.id === localStorage.getItem(DEMO_SESSION)) || null;
  const isAdmin = () => me()?.role === "admin";
  const projClient = (pid) => db.projects.find((p) => p.id === pid)?.client_id;
  const visible = {
    clients: (r) => r.id === me()?.client_id,
    profiles: (r) => r.id === me()?.id,
    projects: (r) => r.client_id === me()?.client_id,
    media_plans: (r) => projClient(r.project_id) === me()?.client_id,
    posts: (r) => projClient(r.project_id) === me()?.client_id && r.status !== "idea",
    post_comments: (r) => { const p = db.posts.find((x) => x.id === r.post_id); return p && visible.posts(p); },
    work_entries: (r) => projClient(r.project_id) === me()?.client_id && (!!r.post_id || !!db.clients.find((c) => c.id === me()?.client_id)?.show_work_reports),
  };
  const guard = () => { if (!isAdmin()) throw new Error("Přístup odepřen"); };
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 60));
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const cascade = { clients: [["projects", "client_id"], ["profiles", "client_id", "null"]], projects: [["media_plans", "project_id"], ["posts", "project_id"], ["work_entries", "project_id"]], posts: [["post_comments", "post_id"]], media_plans: [["posts", "media_plan_id", "null"]] };

  function del(table, id) {
    for (const [t, col, mode] of cascade[table] || []) {
      for (const r of [...db[t]].filter((r) => r[col] === id)) {
        if (mode === "null") r[col] = null; else del(t, r.id);
      }
    }
    db[table] = db[table].filter((r) => r.id !== id);
  }

  return {
    mode: "demo",
    async session() { const p = me(); return p ? wait({ user: { id: p.id, email: p.email }, profile: clone(p) }) : null; },
    async signIn(email, password) {
      email = email.trim().toLowerCase();
      if (db.passwords[email] !== password) throw new Error("Nesprávný e-mail nebo heslo.");
      localStorage.setItem(DEMO_SESSION, db.profiles.find((p) => p.email === email).id);
    },
    async signOut() { localStorage.removeItem(DEMO_SESSION); },
    async changePassword(pw) { db.passwords[me().email] = pw; save(); },
    async resetPassword() { throw new Error("V demo režimu nelze obnovit heslo e-mailem."); },
    onAuth() {},
    resetDemo() { localStorage.removeItem(DEMO_KEY); localStorage.removeItem(DEMO_SESSION); },

    async list(table, { eq = {}, order } = {}) {
      let rows = db[table].filter((r) => isAdmin() || (visible[table] ? visible[table](r) : false));
      for (const [k, v] of Object.entries(eq)) rows = rows.filter((r) => r[k] === v);
      if (order) {
        const [c, asc] = order;
        rows = [...rows].sort((a, b) => ((a[c] ?? "") > (b[c] ?? "") ? 1 : (a[c] ?? "") < (b[c] ?? "") ? -1 : 0) * (asc === false ? -1 : 1));
      }
      return wait(clone(rows));
    },
    async insert(table, row) {
      if (table === "post_comments") {
        const p = db.posts.find((x) => x.id === row.post_id);
        if (!isAdmin() && !(p && visible.posts(p))) throw new Error("Přístup odepřen");
        row = { ...row, author_id: me().id };
      } else guard();
      const r = { id: uid(), created_at: new Date().toISOString(), ...row };
      if (table === "posts") Object.assign(r, { updated_at: r.created_at, media: r.media || [], reminder_sent_at: null });
      db[table].push(r); save(); return wait(clone(r));
    },
    async update(table, id, patch) {
      guard();
      const r = db[table].find((x) => x.id === id);
      Object.assign(r, patch, table === "posts" ? { updated_at: new Date().toISOString() } : {});
      save(); return wait(clone(r));
    },
    async remove(table, id) { guard(); del(table, id); save(); return wait(); },

    async getSettings() {
      const all = { ...db.app_settings };
      if (isAdmin()) return wait(all);
      return wait(Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith("provider_")))); // klient vidí jen údaje dodavatelky
    },
    async setSetting(k, v) { guard(); db.app_settings[k] = v; save(); },
    async getNote(id) { guard(); return db.post_notes[id] || ""; },
    async setNote(id, note) { guard(); db.post_notes[id] = note; save(); },
    async notificationLog() { return wait(clone(db.notification_log).reverse().slice(0, 50)); },

    async upload(clientId, postId, file) {
      guard();
      const path = `${clientId}/${postId}/${Date.now()}_${sanitizeName(file.name)}`;
      if (file.size < 1.5 * 1024 * 1024) {
        const dataUrl = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
        return { path: "demo:" + dataUrl, name: file.name, type: file.type, size: file.size };
      }
      blobs.set(path, URL.createObjectURL(file));
      return { path: "blob:" + path, name: file.name, type: file.type, size: file.size };
    },
    async mediaUrl(path) {
      if (path.startsWith("demo:")) return path.slice(5);
      if (path.startsWith("blob:")) return blobs.get(path.slice(5)) || "";
      return "";
    },
    async removeMedia() {},

    async notify(post_id, event) {
      const p = db.posts.find((x) => x.id === post_id);
      const c = db.clients.find((x) => x.id === projClient(p.project_id));
      const to = isAdmin() && event !== "reminder" ? c.notification_emails : [db.app_settings.admin_notification_email];
      db.notification_log.push({ id: db.notification_log.length + 1, post_id, kind: event, recipients: to, ok: true, error: "DEMO – e-mail nebyl skutečně odeslán", created_at: new Date().toISOString() });
      save(); return { ok: true, demo: true, to };
    },
    async reviewPost(id, status, comment, approveWork = false) {
      const p = db.posts.find((x) => x.id === id);
      if (!p || !(isAdmin() || visible.posts(p))) throw new Error("Přístup odepřen");
      p.status = status; p.updated_at = new Date().toISOString();
      if (comment) db.post_comments.push({ id: uid(), post_id: id, author_id: me().id, author_name: me().full_name, body: comment, created_at: new Date().toISOString() });
      save();
      if (status === "approved" && approveWork) await this.approvePostWork(id);
    },
    async approvePostWork(id) {
      const p = db.posts.find((x) => x.id === id);
      if (!p || !(isAdmin() || visible.posts(p))) throw new Error("Přístup odepřen");
      let n = 0;
      for (const w of db.work_entries) if (w.post_id === id && !w.approved_at) { w.approved_at = new Date().toISOString(); w.approved_by_name = me().full_name; n++; }
      save(); return n;
    },
    async adminUsers(action, b) {
      guard();
      if (b.password !== undefined && b.password.length < 8) throw new Error("Heslo musí mít alespoň 8 znaků");
      if (action === "create") {
        const email = b.email.trim().toLowerCase();
        if (db.passwords[email]) throw new Error("Uživatel s tímto e-mailem už existuje");
        const p = { id: uid(), email, full_name: b.full_name, role: "client", client_id: b.client_id, created_at: new Date().toISOString() };
        db.profiles.push(p); db.passwords[email] = b.password; save(); return { id: p.id };
      }
      const p = db.profiles.find((x) => x.id === b.user_id);
      if (action === "set_password") { db.passwords[p.email] = b.password; save(); return { ok: true }; }
      if (action === "delete") {
        if (p.id === me().id) throw new Error("Nelze smazat vlastní účet");
        delete db.passwords[p.email]; db.profiles = db.profiles.filter((x) => x.id !== p.id); save(); return { ok: true };
      }
    },
  };
}

export const isDemo = !SUPABASE_URL || !SUPABASE_ANON_KEY;
export const api = isDemo ? demoApi() : await supabaseApi();
