// =====================================================================
//  Edge funkce "admin-users" – správa přihlašovacích účtů klientů.
//  Smí volat pouze přihlášený administrátor.
//    { action: "create", email, password, full_name, client_id }
//    { action: "set_password", user_id, password }
//    { action: "delete", user_id }
// =====================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const userClient = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Nepřihlášen" }, 401);
  const { data: me } = await admin.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") return json({ error: "Pouze pro administrátora" }, 403);

  const b = await req.json().catch(() => ({}));
  if (b.password !== undefined && String(b.password).length < 8)
    return json({ error: "Heslo musí mít alespoň 8 znaků" }, 400);

  if (b.action === "create") {
    const { data, error } = await admin.auth.admin.createUser({
      email: b.email, password: b.password, email_confirm: true,
      user_metadata: { full_name: b.full_name, client_id: b.client_id },
    });
    if (error) return json({ error: error.message }, 400);
    // jistota, že profil má správného klienta a roli
    await admin.from("profiles").upsert({
      id: data.user.id, email: b.email, full_name: b.full_name, role: "client", client_id: b.client_id,
    });
    return json({ id: data.user.id });
  }
  if (b.action === "set_password") {
    const { error } = await admin.auth.admin.updateUserById(b.user_id, { password: b.password });
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }
  if (b.action === "delete") {
    if (b.user_id === user.id) return json({ error: "Nelze smazat vlastní účet" }, 400);
    const { error } = await admin.auth.admin.deleteUser(b.user_id);
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }
  return json({ error: "Neznámá akce" }, 400);
});
