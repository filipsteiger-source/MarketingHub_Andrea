// =====================================================================
//  Edge funkce "notify" – odesílání e-mailových notifikací
//
//  Volání z aplikace (přihlášený uživatel):
//    { type: "post", post_id, event: "new" | "status" | "comment" }
//  Volání z plánovače (cron), hlavička  x-cron-secret: <CRON_SECRET>:
//    { type: "reminders" }
//
//  Proměnné (Supabase -> Edge Functions -> Secrets):
//    EMAIL_PROVIDER   brevo (výchozí) | resend
//    BREVO_API_KEY    klíč z Brevo (SMTP & API -> API keys)
//    RESEND_API_KEY   klíč z Resend (pokud používáte Resend)
//    SENDER_EMAIL     ověřená adresa odesílatele (např. vaše gmailová adresa v Brevo)
//    PORTAL_URL       adresa portálu, např. https://uzivatel.github.io/marketing-portal/
//    CRON_SECRET      libovolný dlouhý náhodný řetězec pro připomínky
//  SUPABASE_URL, SUPABASE_ANON_KEY a SUPABASE_SERVICE_ROLE_KEY dodává Supabase automaticky.
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

const NETWORKS: Record<string, string> = {
  facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", linkedin: "LinkedIn",
  youtube: "YouTube", x: "X (Twitter)", pinterest: "Pinterest", other: "Jiná síť",
};
const STATUSES: Record<string, string> = {
  idea: "Nápad", draft: "Rozpracováno", review: "Ke schválení", approved: "Schváleno",
  scheduled: "Naplánováno", published: "Publikováno", rejected: "Vráceno k úpravě",
};

const esc = (s: string) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", dateStyle: "medium", timeStyle: "short" }) : "neurčeno";

async function setting(key: string) {
  const { data } = await admin.from("app_settings").select("value").eq("key", key).maybeSingle();
  return data?.value ?? "";
}

async function sendMail(to: string[], subject: string, html: string, postId: string | null, kind: string) {
  to = [...new Set(to.map((e) => e.trim()).filter((e) => /.+@.+\..+/.test(e)))];
  if (!to.length) return { skipped: true };
  const senderName = (await setting("sender_name")) || "Marketingový portál";
  const sender = env("SENDER_EMAIL");
  let ok = false, error: string | null = null;
  try {
    let res: Response;
    if (env("EMAIL_PROVIDER", "brevo") === "resend") {
      res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: `${senderName} <${sender}>`, to, subject, html }),
      });
    } else {
      res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env("BREVO_API_KEY"), "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: { name: senderName, email: sender }, to: to.map((email) => ({ email })), subject, htmlContent: html }),
      });
    }
    ok = res.ok;
    if (!ok) error = `${res.status} ${await res.text()}`;
  } catch (e) {
    error = String(e);
  }
  await admin.from("notification_log").insert({ post_id: postId, kind, recipients: to, ok, error });
  return { ok, error };
}

function layout(title: string, body: string) {
  const url = env("PORTAL_URL");
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#1f2937">
    <div style="background:#4f46e5;color:#fff;padding:16px 20px;border-radius:10px 10px 0 0;font-size:18px;font-weight:bold">${esc(title)}</div>
    <div style="border:1px solid #e5e7eb;border-top:0;padding:20px;border-radius:0 0 10px 10px">${body}
    ${url ? `<p style="margin-top:24px"><a href="${esc(url)}" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Otevřít portál</a></p>` : ""}
    </div><p style="font-size:12px;color:#9ca3af;text-align:center">Automatická zpráva z Marketingového portálu</p></div>`;
}

function postBlock(p: any) {
  const text = esc((p.content ?? "").slice(0, 600)).replace(/\n/g, "<br>");
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">
    <tr><td style="color:#6b7280;padding:4px 0;width:130px">Klient</td><td><b>${esc(p.client?.name)}</b></td></tr>
    <tr><td style="color:#6b7280;padding:4px 0">Projekt</td><td>${esc(p.project?.name)}</td></tr>
    <tr><td style="color:#6b7280;padding:4px 0">Příspěvek</td><td><b>${esc(p.title)}</b></td></tr>
    <tr><td style="color:#6b7280;padding:4px 0">Síť / formát</td><td>${esc(((p.networks?.length ? p.networks : [p.network]) as string[]).map((n) => NETWORKS[n] ?? n).join(" + "))} · ${esc(p.format)}</td></tr>
    <tr><td style="color:#6b7280;padding:4px 0">Publikace</td><td>${fmtDate(p.scheduled_at)}</td></tr>
    <tr><td style="color:#6b7280;padding:4px 0">Stav</td><td>${esc(STATUSES[p.status] ?? p.status)}</td></tr>
  </table>${text ? `<div style="background:#f9fafb;border-left:3px solid #4f46e5;padding:10px 14px;font-size:14px">${text}</div>` : ""}`;
}

async function loadPost(id: string) {
  const { data: post } = await admin.from("posts").select("*").eq("id", id).maybeSingle();
  if (!post) return null;
  const { data: project } = await admin.from("projects").select("*").eq("id", post.project_id).single();
  const { data: client } = await admin.from("clients").select("*").eq("id", project.client_id).single();
  return { ...post, project, client };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let body: any = {};
  try { body = await req.json(); } catch { /* prázdné tělo */ }

  // ---------- Připomínky (cron) ----------
  if (body.type === "reminders") {
    if (!env("CRON_SECRET") || req.headers.get("x-cron-secret") !== env("CRON_SECRET")) return json({ error: "unauthorized" }, 401);
    const hours = Number(await setting("reminder_hours")) || 24;
    const now = new Date();
    const until = new Date(now.getTime() + hours * 3600_000);
    const { data: due } = await admin.from("posts").select("id")
      .is("reminder_sent_at", null).in("status", ["approved", "scheduled"])
      .gte("scheduled_at", now.toISOString()).lte("scheduled_at", until.toISOString());
    const adminEmail = await setting("admin_notification_email");
    let sent = 0;
    for (const { id } of due ?? []) {
      const p = await loadPost(id);
      if (!p) continue;
      const to = [adminEmail, ...(p.client.notify_reminder ? p.client.notification_emails : [])];
      await sendMail(to, `Připomínka: ${p.title} – ${fmtDate(p.scheduled_at)}`,
        layout("Blíží se publikace příspěvku", `<p>Tento příspěvek je naplánován k publikaci:</p>${postBlock(p)}`), id, "reminder");
      await admin.from("posts").update({ reminder_sent_at: new Date().toISOString() }).eq("id", id);
      sent++;
    }
    return json({ sent });
  }

  // ---------- Události z aplikace ----------
  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "unauthorized" }, 401);
  const { data: profile } = await admin.from("profiles").select("*").eq("id", user.id).single();

  if (body.type !== "post" || !body.post_id) return json({ error: "bad request" }, 400);
  // Ověření přístupu: uživatel musí příspěvek vidět přes RLS
  const { data: visible } = await userClient.from("posts").select("id").eq("id", body.post_id).maybeSingle();
  if (!visible) return json({ error: "forbidden" }, 403);

  const p = await loadPost(body.post_id);
  if (!p) return json({ error: "not found" }, 404);
  const adminEmail = await setting("admin_notification_email");
  const isAdmin = profile?.role === "admin";
  const clientMails: string[] = p.client.notification_emails ?? [];

  if (body.event === "new") {
    if (!isAdmin) return json({ error: "forbidden" }, 403);
    if (!p.client.notify_new_post) return json({ skipped: "client disabled" });
    const r = await sendMail(clientMails, `Nový příspěvek ke kontrole: ${p.title}`,
      layout("Nový příspěvek ke kontrole", `<p>Dobrý den,</p><p>v portálu je připraven nový příspěvek. Prosíme o kontrolu a schválení.</p>${postBlock(p)}`),
      p.id, "new");
    return json(r);
  }

  if (body.event === "status") {
    if (isAdmin) {
      if (!p.client.notify_status_change) return json({ skipped: "client disabled" });
      return json(await sendMail(clientMails, `Změna stavu: ${p.title} – ${STATUSES[p.status]}`,
        layout("Změna stavu příspěvku", `<p>Stav příspěvku byl změněn na <b>${esc(STATUSES[p.status])}</b>.</p>${postBlock(p)}`), p.id, "status"));
    }
    return json(await sendMail([adminEmail], `Klient ${p.client.name}: ${STATUSES[p.status]} – ${p.title}`,
      layout(`Klient: ${STATUSES[p.status]}`, `<p><b>${esc(profile?.full_name ?? user.email ?? "")}</b> změnil(a) stav příspěvku na <b>${esc(STATUSES[p.status])}</b>.</p>${postBlock(p)}`),
      p.id, "client-status"));
  }

  if (body.event === "comment") {
    const { data: last } = await admin.from("post_comments").select("*").eq("post_id", p.id)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    const msg = `<p><b>${esc(last?.author_name ?? "")}</b> napsal(a):</p><blockquote style="border-left:3px solid #d1d5db;margin:0;padding:6px 12px">${esc(last?.body ?? "").replace(/\n/g, "<br>")}</blockquote>${postBlock(p)}`;
    const to = isAdmin ? clientMails : [adminEmail];
    return json(await sendMail(to, `Nový komentář: ${p.title}`, layout("Nový komentář k příspěvku", msg), p.id, "comment"));
  }

  return json({ error: "unknown event" }, 400);
});
