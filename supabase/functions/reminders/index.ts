import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k)!;
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
const ORIGIN = "https://martinkorin-ctrl.github.io";

// Schlüssel liegen in der geschützten Tabelle "config"; VAPID-Schlüssel entstehen beim ersten Start
async function read(key: string) {
  const { data, error } = await db.from("config").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  return data?.value;
}
async function loadVapid() {
  let v = await read("vapid");
  if (!v) {
    await db.from("config").upsert({ key: "vapid", value: webpush.generateVAPIDKeys() }, { onConflict: "key", ignoreDuplicates: true });
    v = await read("vapid");
  }
  webpush.setVapidDetails(ORIGIN + "/lebenskompass/", v.publicKey, v.privateKey);
  return v as { publicKey: string; privateKey: string };
}

const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
const hash = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((b) => b.toString(16).padStart(2, "0")).join("");

// Nur echte Push-Dienste (Apple, Google, Mozilla) als Ziel zulassen
const validEndpoint = (e: string) => {
  try {
    const u = new URL(e);
    return u.protocol === "https:" && /(\.push\.apple\.com|^fcm\.googleapis\.com|\.push\.services\.mozilla\.com)$/.test(u.hostname);
  } catch { return false; }
};

async function send(d: any, r: { title: string; body: string; url: string }) {
  try {
    await webpush.sendNotification(d.subscription, JSON.stringify(r), { TTL: 3600 });
  } catch (e: any) {
    if (e.statusCode === 404 || e.statusCode === 410) await db.from("devices").delete().eq("id", d.id);
    else console.error(e.statusCode, e.body);
  }
}

async function tick() {
  const { data, error } = await db.from("devices").select("*");
  if (error) throw error;
  for (const d of data) {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone: d.timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
    }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    const today = `${p.year}-${p.month}-${p.day}`;
    const now = Number(p.hour) * 60 + Number(p.minute);
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
    let changed = false;
    for (const r of d.reminders) {
      const [h, m] = r.time.split(":").map(Number);
      const late = now - (h * 60 + m);
      const key = `${today} ${r.time}`;
      // bis zu 5 Minuten nachholen, aber nie doppelt senden
      if (!r.days.includes(weekday) || late < 0 || late > 5 || d.sent[r.id] === key) continue;
      await send(d, r);
      d.sent[r.id] = key;
      changed = true;
    }
    if (changed) await db.from("devices").update({ sent: d.sent }).eq("id", d.id);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const b = await req.json();
    const vapid = await loadVapid();
    if (b.action === "tick") {
      if (req.headers.get("x-cron-secret") !== await read("cron_secret")) return reply({ error: "verboten" }, 403);
      await tick();
      return reply({ ok: true });
    }
    if (b.action === "key") return reply({ publicKey: vapid.publicKey });
    if (typeof b.deviceId !== "string" || typeof b.secret !== "string" || b.secret.length < 30) return reply({ error: "ungültig" }, 400);

    const { data: d, error } = await db.from("devices").select("*").eq("id", b.deviceId).maybeSingle();
    if (error) throw error;
    const secret_hash = await hash(b.secret);
    if (d && d.secret_hash !== secret_hash) return reply({ error: "verboten" }, 403);

    if (b.action === "sync") {
      if (!validEndpoint(b.subscription?.endpoint) || !Array.isArray(b.reminders) || b.reminders.length > 50) return reply({ error: "ungültig" }, 400);
      new Intl.DateTimeFormat("de", { timeZone: b.timezone }); // wirft bei ungültiger Zeitzone
      const reminders = b.reminders
        .filter((r: any) => /^\d\d:\d\d$/.test(r.time) && Array.isArray(r.days))
        .map((r: any) => ({ id: String(r.id).slice(0, 40), title: String(r.title).slice(0, 80), body: String(r.body).slice(0, 160), url: String(r.url).slice(0, 40), time: r.time, days: r.days }));
      // Schutz, falls Fremde die Adresse finden: höchstens 10 Geräte
      if (!d) {
        const { count } = await db.from("devices").select("id", { count: "exact", head: true });
        if ((count ?? 0) >= 10) return reply({ error: "Gerätelimit erreicht" }, 429);
      }
      const { error: e } = await db.from("devices").upsert({ id: b.deviceId, secret_hash, subscription: b.subscription, timezone: b.timezone, reminders });
      if (e) throw e;
      return reply({ ok: true });
    }
    if (!d) return reply({ ok: true });
    if (b.action === "delete") { await db.from("devices").delete().eq("id", d.id); return reply({ ok: true }); }
    if (b.action === "test") { await send(d, { title: "Lebenskompass", body: "Die Erinnerungen funktionieren.", url: "#/" }); return reply({ ok: true }); }
    return reply({ error: "unbekannt" }, 400);
  } catch (e) {
    console.error(e);
    return reply({ error: "Fehler" }, 500);
  }
});
