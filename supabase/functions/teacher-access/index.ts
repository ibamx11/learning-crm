// Center owners create, reset and remove teacher logins.
// Runs with the service key, so every request is checked: the caller must own the center
// (or be the platform owner) and the teacher must exist in that center.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const ALLOWED_ORIGINS = ["https://darsbox.vercel.app", "https://ustoz-tau.vercel.app", "http://localhost:5173"];
const TEACHER_DOMAIN = "teacher.ustoz.app";

function cors(req: Request) {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req) => {
  const h = cors(req);
  const out = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return out({ error: "METHOD" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user }, error: uerr } = await admin.auth.getUser(token);
  if (uerr || !user) return out({ error: "UNAUTHORIZED" }, 401);

  let body: any;
  try { body = await req.json(); } catch { return out({ error: "BAD_JSON" }, 400); }
  const action = String(body.action ?? "");
  const teacherId = String(body.teacher_id ?? "");
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(teacherId)) return out({ error: "BAD_TEACHER" }, 400);

  // Which center: the caller's own, or any center for the platform owner (center_id given)
  const { data: isAdminRow } = await admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  let q = admin.from("centers").select("id, owner_id, status, paid_until, data");
  q = isAdminRow && body.center_id ? q.eq("id", String(body.center_id)) : q.eq("owner_id", user.id);
  const { data: center } = await q.maybeSingle();
  if (!center) return out({ error: "NO_CENTER" }, 403);
  const active = center.status === "active" && center.paid_until >= new Date().toISOString().slice(0, 10);
  if (!active && !isAdminRow) return out({ error: "CENTER_INACTIVE" }, 403);
  const teacher = (center.data?.teachers ?? []).find((t: any) => t?.id === teacherId);
  if (!teacher && action !== "remove") return out({ error: "TEACHER_NOT_FOUND" }, 404);

  const { data: member } = await admin.from("center_members").select("user_id, login")
    .eq("center_id", center.id).eq("teacher_id", teacherId).maybeSingle();

  if (action === "create") {
    if (member) return out({ error: "ALREADY_HAS_LOGIN" }, 409);
    const login = String(body.login ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!/^[a-z0-9._-]{3,30}$/.test(login) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) return out({ error: "BAD_LOGIN" }, 400);
    if (password.length < 8 || password.length > 72) return out({ error: "BAD_PASSWORD" }, 400);
    const email = login.includes("@") ? login : `${login}@${TEACHER_DOMAIN}`;
    const { data: created, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: "teacher", center_id: center.id },
      user_metadata: { name: String(teacher.name ?? "").slice(0, 120) },
    });
    if (error || !created.user) {
      const taken = /already|exists|registered/i.test(error?.message ?? "");
      return out({ error: taken ? "LOGIN_TAKEN" : "CREATE_FAILED" }, taken ? 409 : 500);
    }
    const { error: merr } = await admin.from("center_members")
      .insert({ user_id: created.user.id, center_id: center.id, teacher_id: teacherId, login });
    if (merr) { await admin.auth.admin.deleteUser(created.user.id); return out({ error: "CREATE_FAILED" }, 500); }
    return out({ ok: true, login });
  }

  if (action === "password") {
    if (!member) return out({ error: "NO_LOGIN" }, 404);
    const password = String(body.password ?? "");
    if (password.length < 8 || password.length > 72) return out({ error: "BAD_PASSWORD" }, 400);
    const { error } = await admin.auth.admin.updateUserById(member.user_id, { password });
    if (error) return out({ error: "UPDATE_FAILED" }, 500);
    await admin.auth.admin.signOut(member.user_id).catch(() => {});
    return out({ ok: true });
  }

  if (action === "remove") {
    if (!member) return out({ ok: true });
    const { error } = await admin.auth.admin.deleteUser(member.user_id);
    if (error) return out({ error: "DELETE_FAILED" }, 500);
    return out({ ok: true });
  }

  return out({ error: "BAD_ACTION" }, 400);
});
