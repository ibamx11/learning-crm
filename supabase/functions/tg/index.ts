// Telegram bot for parents: one platform bot, every message branded with the center's name.
// Two kinds of callers:
//  1. Telegram itself (webhook) — checked by the secret token header set at setWebhook time.
//  2. Signed-in users of the app — checked by their JWT; they can only notify their own center.
// Notification text is built here from the center's own data, never taken from the request.
// The only free text is a staff reply to a parent, and it only reaches parents linked to a student of that center.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const ALLOWED_ORIGINS = ["https://darsbox.vercel.app", "https://ustoz-tau.vercel.app", "http://localhost:5173"];
const RU_M = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const UZ_M = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const ID = /^[A-Za-z0-9_-]{1,40}$/;

const tashkentDay = (offsetDays = 0) => new Date(Date.now() + 5 * 3600e3 + offsetDays * 864e5).toISOString().slice(0, 10);
const esc = (s: unknown) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!));
const money = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const dmy = (d: string) => d.split("-").reverse().join(".");

function cors(req: Request) {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function secrets() {
  const { data } = await admin.from("platform_secrets").select("tg_token, tg_secret").eq("id", 1).maybeSingle();
  return data ?? { tg_token: null, tg_secret: null };
}

async function tg(token: string, method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

// Sends one message; drops the link when the parent blocked the bot. Returns true when delivered.
async function send(token: string, chatId: number, text: string) {
  let r = await tg(token, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
  if (r.status === 429) {
    await new Promise((res) => setTimeout(res, 1000 * Math.min(10, r.json?.parameters?.retry_after ?? 2)));
    r = await tg(token, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
  }
  if (r.status === 403) await admin.from("tg_links").delete().eq("chat_id", chatId);
  return r.status === 200;
}

// Sends `text(student)` to every linked chat of each student, once per (kind, ref).
async function deliver(token: string, centerId: string, items: { sid: string; ref: string; text: string }[], kind: string) {
  if (!items.length) return { sent: 0, noLink: 0, already: 0 };
  const sids = [...new Set(items.map((i) => i.sid))];
  const { data: links } = await admin.from("tg_links").select("student_id, chat_id").eq("center_id", centerId).in("student_id", sids);
  const { data: done } = await admin.from("tg_sent").select("student_id, ref").eq("center_id", centerId).eq("kind", kind).in("student_id", sids);
  const seen = new Set((done ?? []).map((d) => d.student_id + "|" + d.ref));
  let sent = 0, noLink = 0, already = 0;
  for (const it of items) {
    if (seen.has(it.sid + "|" + it.ref)) { already++; continue; }
    const chats = (links ?? []).filter((l) => l.student_id === it.sid);
    if (!chats.length) { noLink++; continue; }
    let ok = false;
    for (const c of chats) { ok = (await send(token, c.chat_id, it.text)) || ok; await new Promise((r) => setTimeout(r, 40)); }
    if (ok) {
      sent++;
      await admin.from("tg_sent").insert({ center_id: centerId, student_id: it.sid, kind, ref: it.ref });
    }
  }
  return { sent, noLink, already };
}

// ---------------- webhook from Telegram ----------------
async function onUpdate(token: string, u: any) {
  const m = u?.message;
  const chatId = m?.chat?.id;
  if (!chatId || m.chat.type !== "private" || typeof m.text !== "string") return;
  const text = m.text.trim();
  const help =
    "Bu bot o'quv markazidan farzandingiz haqida xabarlar yuboradi: darsga kelmasa, to'lov qabul qilinganda, test natijalari va to'lov eslatmalari.\n" +
    "Ulanish uchun markaz bergan havolani oching.\n\n" +
    "Бот присылает сообщения от учебного центра: пропуски занятий, оплаты, результаты тестов и напоминания. " +
    "Чтобы подключиться, откройте ссылку, которую дал центр.\n\n/stop — отписаться / отключиться";

  const start = text.match(/^\/start(?:@\w+)?(?:\s+([a-f0-9]{32}))?$/i);
  if (start) {
    if (!start[1]) {
      const { data: mine } = await admin.from("tg_links").select("center_id").eq("chat_id", chatId).limit(1);
      return send(token, chatId, mine?.length ? "✅ Siz ulangansiz. / Вы уже подключены.\n\n" + help : help);
    }
    const { data: code } = await admin.from("tg_codes").select("center_id, student_id").eq("code", start[1].toLowerCase()).maybeSingle();
    if (!code) return send(token, chatId, "Havola eskirgan. Markazdan yangisini so'rang.\nСсылка устарела — попросите в центре новую.");
    const { data: c } = await admin.from("centers").select("name, data").eq("id", code.center_id).maybeSingle();
    const st = (c?.data?.students ?? []).find((s: any) => s?.id === code.student_id);
    if (!c || !st) return send(token, chatId, "Havola eskirgan. Markazdan yangisini so'rang.\nСсылка устарела — попросите в центре новую.");
    const name = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ").slice(0, 120);
    await admin.from("tg_links").upsert({ center_id: code.center_id, student_id: code.student_id, chat_id: chatId, name, last_at: new Date().toISOString() },
      { onConflict: "center_id,student_id,chat_id" });
    return send(token, chatId,
      `✅ <b>${esc(c.name)}</b>\n${esc(st.name)} haqidagi xabarlarga ulandingiz.\n` +
      `Вы подключены к сообщениям о ${esc(st.name)}.\n\nDarsga kelmasa, to'lov qabul qilinsa, test natijalari chiqsa yoki to'lov vaqti kelsa — shu yerga yozamiz.\n` +
      `Сюда придут: пропуски, оплаты, результаты тестов и напоминания об оплате.\n\n` +
      `Savolingiz bo'lsa — shu yerga yozing, markaz javob beradi.\nЕсть вопрос — напишите сюда, центр ответит.\n\n/stop — o'chirish / отключить`);
  }
  if (/^\/stop(?:@\w+)?$/i.test(text)) {
    await admin.from("tg_links").delete().eq("chat_id", chatId);
    return send(token, chatId, "Xabarlar o'chirildi. / Уведомления отключены.");
  }
  if (text.startsWith("/")) return send(token, chatId, help);

  // A plain message from a parent goes to the center's chat about the child they linked to last
  const { data: link } = await admin.from("tg_links").select("center_id, student_id, name")
    .eq("chat_id", chatId).order("last_at", { ascending: false }).limit(1).maybeSingle();
  if (!link) return send(token, chatId, help);
  const { data: c } = await admin.from("centers").select("name, status, paid_until").eq("id", link.center_id).maybeSingle();
  if (!c || c.status !== "active" || c.paid_until < tashkentDay())
    return send(token, chatId, "Hozir markaz xabarlarni qabul qilmayapti.\nСейчас центр не принимает сообщения.");
  const { data: last } = await admin.from("chat_messages").select("created_at, author_role")
    .eq("center_id", link.center_id).eq("kind", "parent").eq("peer", link.student_id).order("id", { ascending: false }).limit(1).maybeSingle();
  const { count } = await admin.from("chat_messages").select("id", { count: "exact", head: true })
    .eq("center_id", link.center_id).eq("kind", "parent").eq("peer", link.student_id).eq("author_role", "parent")
    .gte("created_at", new Date(Date.now() - 60e3).toISOString());
  if ((count ?? 0) >= 20) return;
  const name = ([m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || link.name || "Ota-ona").slice(0, 120);
  const { error } = await admin.from("chat_messages").insert({
    center_id: link.center_id, kind: "parent", peer: link.student_id, author_role: "parent", author_name: name, body: text.slice(0, 2000),
  });
  if (error) return send(token, chatId, "Xabar yuborilmadi, keyinroq urinib ko'ring.\nНе удалось отправить — попробуйте позже.");
  const quiet = !last || last.author_role !== "parent" || Date.now() - new Date(last.created_at).getTime() > 30 * 60e3;
  if (quiet) await send(token, chatId, `✉️ <b>${esc(c.name)}</b>: xabaringiz yetkazildi. / сообщение передано.`);
}

// Who is calling: the owner, a teacher (teacherId) or a staff member (staff) — with their permissions
async function staffFor(userId: string, isAdmin: boolean, centerId?: string) {
  const cols = "id, name, owner_id, owner_name, status, paid_until, data";
  let center: any = null, teacherId: string | null = null, staff: any = null, perms: string[] = [];
  if (isAdmin && centerId) ({ data: center } = await admin.from("centers").select(cols).eq("id", centerId).maybeSingle());
  if (!center) ({ data: center } = await admin.from("centers").select(cols).eq("owner_id", userId).maybeSingle());
  if (!center) {
    const { data: mem } = await admin.from("center_members").select("center_id, teacher_id, role, name, title, perms").eq("user_id", userId).maybeSingle();
    if (mem) {
      ({ data: center } = await admin.from("centers").select(cols).eq("id", mem.center_id).maybeSingle());
      perms = mem.perms ?? [];
      if (mem.role === "staff") staff = mem; else teacherId = mem.teacher_id;
    }
  }
  return { center, teacherId, staff, perms };
}

// ---------------- requests from the app ----------------
Deno.serve(async (req) => {
  const h = cors(req);
  const out = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return out({ error: "METHOD" }, 405);

  const sec = await secrets();

  // Telegram webhook
  const hook = req.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (hook !== null) {
    if (!sec.tg_secret || !sec.tg_token || hook !== sec.tg_secret) return new Response("forbidden", { status: 403 });
    try { await onUpdate(sec.tg_token, await req.json()); } catch (e) { console.error("update failed", e); }
    return new Response("ok");
  }

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user }, error: uerr } = await admin.auth.getUser(jwt);
  if (uerr || !user) return out({ error: "UNAUTHORIZED" }, 401);
  let body: any;
  try { body = await req.json(); } catch { return out({ error: "BAD_JSON" }, 400); }
  const action = String(body.action ?? "");
  const { data: adminRow } = await admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  const isAdmin = !!adminRow;

  // Platform owner connects the bot
  if (action === "setup" || action === "disconnect") {
    if (!isAdmin) return out({ error: "FORBIDDEN" }, 403);
    if (action === "disconnect") {
      if (sec.tg_token) await tg(sec.tg_token, "deleteWebhook", { drop_pending_updates: true });
      await admin.from("platform_secrets").upsert({ id: 1, tg_token: null, tg_secret: null, updated_at: new Date().toISOString() });
      await admin.from("platform_settings").update({ tg_bot: null }).eq("id", 1);
      return out({ ok: true });
    }
    const token = String(body.token ?? "").trim();
    if (!/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(token)) return out({ error: "BAD_TOKEN" }, 400);
    const me = await tg(token, "getMe", {});
    if (me.status !== 200 || !me.json?.result?.username) return out({ error: "BAD_TOKEN" }, 400);
    const secret = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const hookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/tg`;
    const wh = await tg(token, "setWebhook", { url: hookUrl, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
    if (wh.status !== 200) return out({ error: "WEBHOOK_FAILED", detail: wh.json?.description }, 502);
    await tg(token, "setMyDescription", { description: "O'quv markazidan xabarlar: davomat, to'lovlar, eslatmalar.\nСообщения от учебного центра: посещаемость, оплаты, напоминания." });
    await tg(token, "setMyCommands", { commands: [{ command: "start", description: "Boshlash / Начать" }, { command: "stop", description: "O'chirish / Отключить" }] });
    await admin.from("platform_secrets").upsert({ id: 1, tg_token: token, tg_secret: secret, updated_at: new Date().toISOString() });
    await admin.from("platform_settings").update({ tg_bot: me.json.result.username }).eq("id", 1);
    return out({ ok: true, bot: me.json.result.username });
  }

  if (!sec.tg_token) return out({ error: "BOT_OFF" }, 409);

  // Which center: the platform owner may name one; everyone else gets their own (as owner, teacher or staff)
  const { center, teacherId, staff, perms } = await staffFor(user.id, isAdmin, body.center_id ? String(body.center_id) : undefined);
  if (!center) return out({ error: "NO_CENTER" }, 403);
  const active = center.status === "active" && center.paid_until >= tashkentDay();
  if (!active && !isAdmin) return out({ error: "CENTER_INACTIVE" }, 403);

  const d = center.data ?? {};
  const students: any[] = Array.isArray(d.students) ? d.students : [];
  const groups: any[] = Array.isArray(d.groups) ? d.groups : [];
  const payments: any[] = Array.isArray(d.payments) ? d.payments : [];
  const gOf = (id: string) => groups.find((g) => g?.id === id);
  const cn = esc(center.name || "O'quv markaz");

  // Staff answers a parent: saved to the chat and sent to every Telegram chat linked to that student
  if (action === "parent_reply") {
    const isOwner = center.owner_id === user.id || isAdmin;
    if (!isOwner && !perms.includes("parents")) return out({ error: "FORBIDDEN" }, 403);
    if (!active) return out({ error: "CENTER_INACTIVE" }, 403);
    const sid = String(body.student_id ?? ""), text = String(body.text ?? "").trim();
    if (!ID.test(sid) || !text || text.length > 2000) return out({ error: "BAD_INPUT" }, 400);
    const s = students.find((x) => x?.id === sid);
    if (!s) return out({ error: "NO_STUDENT" }, 404);
    if (teacherId !== null && gOf(s.groupId)?.teacherId !== teacherId) return out({ error: "FORBIDDEN" }, 403);
    const { data: links } = await admin.from("tg_links").select("chat_id").eq("center_id", center.id).eq("student_id", sid);
    if (!links?.length) return out({ error: "NO_LINK" }, 409);
    const author = staff
      ? [String(staff.name || "").trim() || "Xodim", String(staff.title || "").trim()].filter(Boolean).join(" · ")
      : teacherId === null
      ? (String(center.owner_name || "").trim() || "Administrator")
      : String((Array.isArray(d.teachers) ? d.teachers : []).find((t: any) => t?.id === teacherId)?.name || "O'qituvchi");
    const role = staff ? "staff" : teacherId === null ? "owner" : "teacher";
    const { data: msg, error } = await admin.from("chat_messages").insert({
      center_id: center.id, kind: "parent", peer: sid, author_id: user.id, author_role: role, author_name: author.slice(0, 120), body: text,
    }).select("*").single();
    if (error) return out({ error: "SAVE_FAILED" }, 500);
    let sent = 0;
    for (const l of links) { if (await send(sec.tg_token, l.chat_id, `💬 <b>${cn}</b> · ${esc(author)}\n${esc(text)}`)) sent++; }
    return out({ sent, message: msg });
  }

  if (action === "attendance") {
    if (staff && !perms.includes("attendance")) return out({ error: "FORBIDDEN" }, 403);
    const groupId = String(body.group_id ?? ""), day = String(body.day ?? "");
    if (!ID.test(groupId) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return out({ error: "BAD_INPUT" }, 400);
    if (day !== tashkentDay() && day !== tashkentDay(-1)) return out({ error: "OLD_DAY" }, 400);
    const g = gOf(groupId);
    if (!g) return out({ error: "NO_GROUP" }, 404);
    if (teacherId !== null && g.teacherId !== teacherId) return out({ error: "FORBIDDEN" }, 403);
    const { data: rows } = await admin.from("attendance").select("student_id, status")
      .eq("center_id", center.id).eq("group_id", groupId).eq("day", day).in("status", ["a", "l"]);
    const items = (rows ?? []).map((r) => {
      const s = students.find((x) => x?.id === r.student_id && x?.groupId === groupId);
      if (!s) return null;
      const n = esc(s.name), gn = esc(g.name), when = `${gn}, ${dmy(day)}`;
      const text = r.status === "a"
        ? `🔴 <b>${cn}</b>\n${n} darsga kelmadi — ${when}.\n${n} не пришёл(а) на занятие — ${when}.`
        : `🟡 <b>${cn}</b>\n${n} darsga kechikib keldi — ${when}.\n${n} опоздал(а) на занятие — ${when}.`;
      return { sid: s.id, ref: `${groupId}|${day}|${r.status}`, text };
    }).filter(Boolean) as any[];
    return out(await deliver(sec.tg_token, center.id, items, "att"));
  }

  // Test results: each linked parent gets their child's score; a corrected score is sent again, an unchanged one is not
  if (action === "test") {
    if (staff && !perms.includes("attendance")) return out({ error: "FORBIDDEN" }, 403);
    const testId = String(body.test_id ?? "");
    if (!ID.test(testId)) return out({ error: "BAD_INPUT" }, 400);
    const { data: t } = await admin.from("tests").select("group_id, day, title, max_score, scores").eq("center_id", center.id).eq("id", testId).maybeSingle();
    if (!t) return out({ error: "NO_TEST" }, 404);
    if (String(t.day) < tashkentDay(-31)) return out({ error: "OLD_TEST" }, 400);
    const g = gOf(t.group_id);
    if (!g) return out({ error: "NO_GROUP" }, 404);
    if (teacherId !== null && g.teacherId !== teacherId) return out({ error: "FORBIDDEN" }, 403);
    const max = +t.max_score || 0, sc = t.scores && typeof t.scores === "object" ? t.scores : {};
    const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
    const items = students.filter((x) => x?.groupId === t.group_id && sc[x.id] !== undefined && sc[x.id] !== null && Number.isFinite(+sc[x.id])).map((x) => {
      const v = +sc[x.id], p = max ? Math.round(v / max * 100) : 0, n = esc(x.name), tt = esc(t.title), gn = esc(g.name), d = dmy(String(t.day));
      const text = `📝 <b>${cn}</b>\n${n}: «${tt}» — ${fmt(v)} / ${fmt(max)} ball (${p}%), ${gn}, ${d}.\n` +
        `${n}: «${tt}» — ${fmt(v)} из ${fmt(max)} баллов (${p}%), ${gn}, ${d}.`;
      return { sid: x.id, ref: `${testId}|${v}|${max}`, text };
    });
    return out(await deliver(sec.tg_token, center.id, items, "test"));
  }

  if (teacherId !== null) return out({ error: "FORBIDDEN" }, 403);
  if (staff && !perms.includes("payments")) return out({ error: "FORBIDDEN" }, 403);

  if (action === "payment") {
    const pid = String(body.payment_id ?? "");
    const p = payments.find((x) => x?.id === pid);
    if (!ID.test(pid) || !p) return out({ error: "NO_PAYMENT" }, 404);
    if (String(p.date) < tashkentDay(-7)) return out({ error: "OLD_DAY" }, 400);
    const s = students.find((x) => x?.id === p.studentId);
    if (!s) return out({ error: "NO_STUDENT" }, 404);
    const g = gOf(s.groupId), n = esc(s.name), amt = money(+p.amount || 0);
    const text = `🟢 <b>${cn}</b>\nTo'lov qabul qilindi: ${n} — ${amt} so'm${g ? ` (${esc(g.name)})` : ""}, ${dmy(String(p.date))}. Rahmat!\n` +
      `Оплата получена: ${n} — ${amt} сум${g ? ` (${esc(g.name)})` : ""}, ${dmy(String(p.date))}. Спасибо!`;
    return out(await deliver(sec.tg_token, center.id, [{ sid: s.id, ref: pid, text }], "pay"));
  }

  if (action === "debts") {
    const today = tashkentDay(), month = today.slice(0, 7), mi = +month.slice(5) - 1;
    const items = students.map((s) => {
      const g = gOf(s?.groupId);
      if (!g || !(+g.price > 0)) return null;
      const paid = payments.filter((p) => p?.studentId === s.id && String(p.date).slice(0, 7) === month).reduce((a, p) => a + (+p.amount || 0), 0);
      // the student's own monthly fee after their discount (percent or fixed sum), same rule as feeOf() in index.html
      const disc = Math.max(0, +s.disc || 0);
      const fee = Math.max(0, Math.round(s.discType === "sum" ? +g.price - disc : +g.price * (100 - Math.min(100, disc)) / 100));
      const debt = Math.max(0, fee - paid);
      if (!debt) return null;
      const n = esc(s.name), gn = esc(g.name), amt = money(debt);
      const text = `🔔 <b>${cn}</b>\n${n}: «${gn}» kursi uchun ${UZ_M[mi]} oyi to'lovidan ${amt} so'm qoldi.\n` +
        `${n}: за «${gn}» за ${RU_M[mi]} осталось оплатить ${amt} сум.`;
      return { sid: s.id, ref: today, text };
    }).filter(Boolean) as any[];
    return out({ ...(await deliver(sec.tg_token, center.id, items, "debt")), debtors: items.length });
  }

  return out({ error: "BAD_ACTION" }, 400);
});
