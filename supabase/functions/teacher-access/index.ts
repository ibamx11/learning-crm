// Center owners create, change and remove logins for their people: teachers and staff (managers, accountants and others).
// Runs with the service key, so every request is checked: the caller must own the center
// (or be the platform owner), and a teacher login must belong to a teacher of that center.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const ALLOWED_ORIGINS = ["https://darsbox.vercel.app", "https://ustoz-tau.vercel.app", "http://localhost:5173"];
const LOGIN_DOMAIN = "teacher.ustoz.app"; // kept so logins made before the rename keep working
const TEACHER_PERMS = ["parents", "phones"];
const STAFF_PERMS = ["leads", "students", "groups", "teachers", "attendance", "payments", "reports", "chat", "parents"];

function cors(req: Request) {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const perms = (v: unknown, allowed: string[]) =>
  [...new Set((Array.isArray(v) ? v : []).map(String).filter((p) => allowed.includes(p)))];
const text = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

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

  // Which center: the caller's own, or any center for the platform owner (center_id given)
  const { data: isAdminRow } = await admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  let q = admin.from("centers").select("id, owner_id, status, paid_until, data");
  q = isAdminRow && body.center_id ? q.eq("id", String(body.center_id)) : q.eq("owner_id", user.id);
  const { data: center } = await q.maybeSingle();
  if (!center) return out({ error: "NO_CENTER" }, 403);
  const active = center.status === "active" && center.paid_until >= new Date().toISOString().slice(0, 10);
  if (!active && !isAdminRow && action !== "remove") return out({ error: "CENTER_INACTIVE" }, 403);

  // Makes the auth user and the membership row together; undoes the user if the row fails
  async function createLogin(row: Record<string, unknown>, role: "teacher" | "staff", displayName: string) {
    const login = String(body.login ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!/^[a-z0-9._-]{3,30}$/.test(login) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) return out({ error: "BAD_LOGIN" }, 400);
    if (password.length < 8 || password.length > 72) return out({ error: "BAD_PASSWORD" }, 400);
    const email = login.includes("@") ? login : `${login}@${LOGIN_DOMAIN}`;
    const { data: created, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role, center_id: center.id },
      user_metadata: { name: displayName.slice(0, 120) },
    });
    if (error || !created.user) {
      const taken = /already|exists|registered/i.test(error?.message ?? "");
      return out({ error: taken ? "LOGIN_TAKEN" : "CREATE_FAILED" }, taken ? 409 : 500);
    }
    const { error: merr } = await admin.from("center_members")
      .insert({ ...row, user_id: created.user.id, center_id: center.id, login, role });
    if (merr) { await admin.auth.admin.deleteUser(created.user.id); return out({ error: "CREATE_FAILED" }, 500); }
    return out({ ok: true, login, id: row.teacher_id });
  }

  if (action === "staff_create") {
    const name = text(body.name, 120);
    if (!name) return out({ error: "BAD_NAME" }, 400);
    const { count } = await admin.from("center_members").select("user_id", { count: "exact", head: true })
      .eq("center_id", center.id).eq("role", "staff");
    if ((count ?? 0) >= 50) return out({ error: "TOO_MANY" }, 409);
    const id = "s" + crypto.randomUUID().replace(/-/g, "").slice(0, 15);
    return createLogin({ teacher_id: id, name, title: text(body.title, 60), perms: perms(body.perms, STAFF_PERMS) }, "staff", name);
  }

  const memberId = String(body.teacher_id ?? "");
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(memberId)) return out({ error: "BAD_TEACHER" }, 400);
  const { data: member } = await admin.from("center_members").select("user_id, login, role")
    .eq("center_id", center.id).eq("teacher_id", memberId).maybeSingle();

  if (action === "create") {
    const teacher = (center.data?.teachers ?? []).find((t: any) => t?.id === memberId);
    if (!teacher) return out({ error: "TEACHER_NOT_FOUND" }, 404);
    if (member) return out({ error: "ALREADY_HAS_LOGIN" }, 409);
    const p = body.perms === undefined ? TEACHER_PERMS : perms(body.perms, TEACHER_PERMS);
    return createLogin({ teacher_id: memberId, perms: p }, "teacher", String(teacher.name ?? ""));
  }

  if (!member) return action === "remove" ? out({ ok: true }) : out({ error: "NO_LOGIN" }, 404);

  if (action === "perms") {
    const staff = member.role === "staff";
    const patch: Record<string, unknown> = { perms: perms(body.perms, staff ? STAFF_PERMS : TEACHER_PERMS) };
    if (staff) {
      const name = text(body.name, 120);
      if (!name) return out({ error: "BAD_NAME" }, 400);
      patch.name = name; patch.title = text(body.title, 60);
    }
    const { error } = await admin.from("center_members").update(patch).eq("user_id", member.user_id);
    if (error) return out({ error: "UPDATE_FAILED" }, 500);
    return out({ ok: true });
  }

  if (action === "password") {
    const password = String(body.password ?? "");
    if (password.length < 8 || password.length > 72) return out({ error: "BAD_PASSWORD" }, 400);
    const { error } = await admin.auth.admin.updateUserById(member.user_id, { password });
    if (error) return out({ error: "UPDATE_FAILED" }, 500);
    await admin.rpc("revoke_sessions", { p_user: member.user_id });
    return out({ ok: true });
  }

  if (action === "remove") {
    const { error } = await admin.auth.admin.deleteUser(member.user_id);
    if (error) return out({ error: "DELETE_FAILED" }, 500);
    return out({ ok: true });
  }

  return out({ error: "BAD_ACTION" }, 400);
});
