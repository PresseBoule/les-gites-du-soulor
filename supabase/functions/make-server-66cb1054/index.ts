// src/supabase/functions/server/index.tsx
import { Hono } from "npm:hono@4.12.7";
import { cors } from "npm:hono@4.12.7/cors";
import { createClient as createClient2 } from "jsr:@supabase/supabase-js@2.49.8";

// src/supabase/functions/server/kv_store.tsx
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
var client = () => createClient(
  Deno.env.get("SUPABASE_URL"),
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
);
var set = async (key, value) => {
  const supabase = client();
  const { error } = await supabase.from("kv_store_66cb1054").upsert({
    key,
    value
  });
  if (error) {
    throw new Error(error.message);
  }
};
var get = async (key) => {
  const supabase = client();
  const { data, error } = await supabase.from("kv_store_66cb1054").select("value").eq("key", key).maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data?.value;
};
var del = async (key) => {
  const supabase = client();
  const { error } = await supabase.from("kv_store_66cb1054").delete().eq("key", key);
  if (error) {
    throw new Error(error.message);
  }
};
var mset = async (keys, values) => {
  const supabase = client();
  const { error } = await supabase.from("kv_store_66cb1054").upsert(keys.map((k, i) => ({ key: k, value: values[i] })));
  if (error) {
    throw new Error(error.message);
  }
};
var mget = async (keys) => {
  const supabase = client();
  const { data, error } = await supabase.from("kv_store_66cb1054").select("key, value").in("key", keys);
  if (error) {
    throw new Error(error.message);
  }
  const valuesByKey = new Map((data ?? []).map((row) => [row.key, row.value]));
  return keys.map((key) => valuesByKey.get(key));
};

// src/lib/pricing.mjs
var SEASON_PERIODS = [
  ["2025-11-02", "2025-12-19", "basse"],
  ["2026-01-04", "2026-02-08", "basse"],
  ["2026-03-08", "2026-04-03", "basse"],
  ["2026-05-03", "2026-05-14", "basse"],
  ["2026-05-17", "2026-05-22", "basse"],
  ["2026-05-26", "2026-06-26", "basse"],
  ["2026-09-25", "2026-10-16", "basse"],
  ["2025-10-17", "2025-11-02", "moyenne"],
  ["2026-04-03", "2026-05-03", "moyenne"],
  ["2026-05-14", "2026-05-17", "moyenne"],
  ["2026-05-22", "2026-05-26", "moyenne"],
  ["2026-08-30", "2026-09-25", "moyenne"],
  ["2026-10-16", "2026-11-01", "moyenne"],
  ["2025-12-19", "2026-01-04", "haute"],
  ["2026-02-08", "2026-03-08", "haute"],
  ["2026-06-26", "2026-08-30", "haute"],
  // Périodes 2026-2027 : début inclus, fin exclue.
  ["2026-12-18", "2027-01-04", "haute"],
  ["2027-01-04", "2027-02-06", "basse"],
  ["2027-02-06", "2027-03-08", "haute"],
  ["2027-03-08", "2027-04-02", "basse"],
  ["2027-04-02", "2027-05-03", "moyenne"],
  ["2027-05-03", "2027-05-05", "basse"],
  ["2027-05-05", "2027-05-10", "moyenne"],
  ["2027-05-10", "2027-07-02", "basse"],
  ["2027-07-02", "2027-09-01", "haute"]
];
function normalizeDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = /* @__PURE__ */ new Date(value + "T00:00:00Z");
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}
function validatePricing(config) {
  if (!config || !Array.isArray(config.periods) || !config.periods.length || config.periods.length > 300) throw new Error("P\xE9riodes tarifaires invalides");
  const sorted = [...config.periods].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  for (let i = 0; i < sorted.length; i++) {
    const period = sorted[i];
    if (!Array.isArray(period) || period.length !== 3 || !normalizeDate(period[0]) || !normalizeDate(period[1]) || period[1] <= period[0] || !["basse", "moyenne", "haute"].includes(period[2])) throw new Error("V\xE9rifiez les dates et la saison de chaque p\xE9riode");
    if (i && sorted[i - 1][1] > period[0]) throw new Error("Deux p\xE9riodes tarifaires se chevauchent");
  }
  for (const season of ["basse", "moyenne", "haute"]) {
    const rates = config.prices?.[season];
    if (!rates || ["singleNight", "nightly", "weekly"].some((key) => !Number.isFinite(rates[key]) || rates[key] <= 0 || rates[key] > 1e5)) throw new Error("Montants tarifaires invalides");
    if (Math.abs(rates.weekly - rates.nightly * 7) > 5e-3) throw new Error("Le prix de la semaine doit correspondre \xE0 sept nuit\xE9es au tarif d\xE9gressif");
  }
  return config;
}
function pricingFromContent(content) {
  if (!content || !content.tarifs) throw new Error("Tarifs non publi\xE9s");
  const money = (value) => {
    if (typeof value !== "string" || !/^\d+(?:[.,]\d{1,2})?\s*€?$/.test(value.trim())) return NaN;
    return Number(value.replace(/[€\s]/g, "").replace(",", "."));
  };
  const prices = Object.fromEntries(["basse", "moyenne", "haute"].map((season, index) => [season, {
    singleNight: money(content.tarifs?.[0]?.prices?.[index]?.price),
    nightly: money(content.tarifs?.[1]?.prices?.[index]?.price),
    weekly: money(content.tarifs?.[2]?.prices?.[index]?.price)
  }]));
  return validatePricing({ prices, periods: content.seasonPeriods || SEASON_PERIODS });
}

// src/lib/bookingRules.mjs
var DEFAULT_BOOKING_RULES = {
  minNights: 1,
  maxNights: 366,
  wellnessDailyHours: 2,
  wellnessHours: [15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1]
};
function validateBookingRules(rules) {
  if (!rules || typeof rules !== "object" || Array.isArray(rules) || Object.keys(rules).sort().join(",") !== Object.keys(DEFAULT_BOOKING_RULES).sort().join(",")) throw Error("R\xE8gles de r\xE9servation invalides");
  if (!Number.isInteger(rules.minNights) || rules.minNights < 1 || rules.minNights > 366 || !Number.isInteger(rules.maxNights) || rules.maxNights < rules.minNights || rules.maxNights > 366) throw Error("Dur\xE9e des s\xE9jours invalide");
  if (!Array.isArray(rules.wellnessHours) || rules.wellnessHours.length < 1 || rules.wellnessHours.length > 24 || new Set(rules.wellnessHours).size !== rules.wellnessHours.length || rules.wellnessHours.some((hour) => !Number.isInteger(hour) || hour < 0 || hour > 23)) throw Error("Cr\xE9neaux bien-\xEAtre invalides");
  if (!Number.isInteger(rules.wellnessDailyHours) || rules.wellnessDailyHours < 1 || rules.wellnessDailyHours > rules.wellnessHours.length) throw Error("Limite quotidienne bien-\xEAtre invalide");
  return rules;
}

// src/lib/contentModel.mjs
var CONTENT_KEYS = ["tarifs", "gites", "contact", "social", "hero", "infoCards", "wellness", "navigation", "texts", "pages", "images", "fields", "seasonPeriods", "calendarTheme", "bookingRules"];
var forbidden = /* @__PURE__ */ new Set(["__proto__", "prototype", "constructor"]);
function isImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  if (/^\/(?!\/)/.test(value)) return !/[\s<>"'\\]/.test(value);
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
function validateContent(content) {
  if (!content || typeof content !== "object" || Array.isArray(content)) throw new Error("Contenu invalide");
  if (Object.keys(content).some((key) => !CONTENT_KEYS.includes(key))) throw new Error("Rubrique inconnue");
  function visit(value, depth = 0, path = "") {
    if (depth > 14) throw new Error("Contenu trop imbriqu\xE9");
    if (typeof value === "string") {
      if (value.length > 3e4) throw new Error("Texte trop long");
      if (/(?:^|\.)(?:image|imageMain|imageSecondaire|gallery\.\d+|imageHero)$/.test(path) && !isImageUrl(value)) throw new Error("Adresse de photo invalide");
      if (path.startsWith("social.") && !path.endsWith("Handle") && !/^https:\/\//i.test(value)) throw new Error("Les liens des r\xE9seaux sociaux doivent commencer par https://");
    } else if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        if (forbidden.has(key)) throw new Error("Champ interdit");
        visit(item, depth + 1, path ? `${path}.${key}` : key);
      }
    } else if (value !== null && !["number", "boolean"].includes(typeof value)) throw new Error("Valeur invalide");
  }
  visit(content);
  if (content.gites && (!Array.isArray(content.gites) || content.gites.some((item) => !item || typeof item.nom !== "string"))) throw new Error("Liste des g\xEEtes invalide");
  if (content.calendarTheme && (typeof content.calendarTheme !== "object" || Array.isArray(content.calendarTheme) || Object.entries(content.calendarTheme).some(([key, value]) => !["background", "surface", "accent"].includes(key) || typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value)))) throw new Error("Couleurs des calendriers invalides");
  if (content.bookingRules) validateBookingRules(content.bookingRules);
  if (content.tarifs) {
    if (!Array.isArray(content.tarifs) || content.tarifs.length !== 3) throw new Error("Les trois formules tarifaires sont requises");
    for (const option of content.tarifs) {
      if (!Array.isArray(option.prices) || option.prices.length !== 3) throw new Error("Les trois saisons sont requises");
      for (const price of option.prices) if (!/^\d+(?:[.,]\d{1,2})?\s*€?$/.test(price.price?.trim() || "") || Number(price.price.replace(/[€\s]/g, "").replace(",", ".")) <= 0) throw new Error("Chaque tarif doit \xEAtre un montant positif en euros");
    }
  }
  for (const field of Object.values(content.fields || {})) {
    if (!field || !["text", "image"].includes(field.kind) || typeof field.value !== "string") throw new Error("Champ \xE9ditorial invalide");
    if (field.kind === "image" && !isImageUrl(field.value)) throw new Error("Adresse de photo invalide");
  }
  if (content.tarifs || content.seasonPeriods) pricingFromContent(content);
  return content;
}

// src/supabase/functions/server/security.mjs
var encoder = new TextEncoder();
async function digest(value) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function passwordHash(password, salt = crypto.randomUUID()) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 21e4 }, key, 256);
  return { algorithm: "pbkdf2-sha256", salt, hash: Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("") };
}
async function passwordMatches(supplied, stored) {
  if (typeof supplied !== "string" || supplied.length > 512 || !stored) return false;
  if (typeof stored === "string") {
    return stored !== "admin123" && await digest(supplied) === await digest(stored);
  }
  if (stored.algorithm !== "pbkdf2-sha256" || typeof stored.salt !== "string") return false;
  return (await passwordHash(supplied, stored.salt)).hash === stored.hash;
}
function validateNewPassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 128) throw new Error("Choisissez un mot de passe de 12 \xE0 128 caract\xE8res.");
}
function detectImage(bytes) {
  if (bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return { ext: "jpg", mime: "image/jpeg" };
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) return { ext: "png", mime: "image/png" };
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

// src/lib/reservationModel.mjs
var TABLES = { gite: "kv_store_497309b8", wellness: "kv_store_2b20b999" };
var GITE_NAMES = { soum: "Le Soum", tech: "Le Tech", suyen: "Le Suyen", estaing: "L\u2019Estaing" };
var WELLNESS_HOURS = [15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1];
function adminReservationRecord(kind, input, existing = null, giteFromKey = null, rules = { minNights: 1, maxNights: 366, wellnessHours: WELLNESS_HOURS }) {
  if (!input || typeof input !== "object" || Array.isArray(input) || !["gite", "wellness"].includes(kind)) throw Error("R\xE9servation invalide.");
  const manualBlock = existing ? existing.manualBlock === true : input.manualBlock === true;
  const gite = kind === "gite" ? giteFromKey || input.gite : input.gite || null;
  if (kind === "gite" && !Object.hasOwn(GITE_NAMES, gite)) throw Error("G\xEEte inconnu.");
  if (kind === "wellness" && gite !== null && !Object.hasOwn(GITE_NAMES, gite)) throw Error("G\xEEte inconnu.");
  const rawName = kind === "gite" ? input.customerName : input.clientName;
  const rawEmail = kind === "gite" ? input.customerEmail : input.clientEmail;
  const name = manualBlock ? "Blocage manuel" : String(rawName ?? (kind === "gite" ? existing?.customerName : existing?.clientName) ?? "").trim();
  const email = manualBlock ? "" : String(rawEmail ?? (kind === "gite" ? existing?.customerEmail : existing?.clientEmail) ?? "").trim();
  if (name.length > 120 || email.length > 254 || email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error("Coordonn\xE9es invalides.");
  const base = { ...existing || {}, manualBlock, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  if (kind === "gite") {
    const startDate = dateKey(input.startDate ?? existing?.startDate), endDate = dateKey(input.endDate ?? existing?.endDate);
    const nights = (Date.parse(endDate) - Date.parse(startDate)) / 864e5;
    if (!startDate || !endDate || !Number.isInteger(nights) || nights < rules.minNights || nights > rules.maxNights) throw Error("Dates du s\xE9jour invalides.");
    const phone = manualBlock ? "" : String(input.customerPhone ?? existing?.customerPhone ?? "").trim();
    if (phone.length > 30) throw Error("T\xE9l\xE9phone invalide.");
    return { ...base, gite, startDate, endDate, customerName: name, customerEmail: email, customerPhone: phone };
  }
  const date = dateKey(input.date ?? existing?.date), hour = Number(input.hour ?? existing?.hour);
  if (!date || !rules.wellnessHours.includes(hour)) throw Error("Date ou cr\xE9neau bien-\xEAtre invalide.");
  return { ...base, date, hour, gite, clientName: name, clientEmail: email };
}
function reservationFingerprint(value) {
  const canonical = (item) => Array.isArray(item) ? item.map(canonical) : item && typeof item === "object" ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, canonical(item[key])])) : item;
  return JSON.stringify(canonical(value));
}
function dateKey(value) {
  if (typeof value !== "string") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = /* @__PURE__ */ new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    if (!dateKey(value.slice(0, 10))) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(date);
  }
  return null;
}
function keyIsValid(kind, key) {
  return typeof key === "string" && key.length <= 220 && (kind === "gite" ? /^booking:(soum|tech|suyen|estaing):[A-Za-z0-9_.:-]+$/ : /^booking:[A-Za-z0-9_.:-]+$/).test(key);
}
function active(record) {
  return !["cancelled", "rejected"].includes(record.status);
}
function applyAction(record, action, now = (/* @__PURE__ */ new Date()).toISOString(), kind = "gite") {
  const next = structuredClone(record);
  if (action === "archive") {
    if (record.archivedAt) throw Error("Cette r\xE9servation est d\xE9j\xE0 dans la corbeille.");
    next.previousStatus = record.status || (kind === "wellness" ? "accepted" : "pending");
    next.status = "cancelled";
    next.archivedAt = now;
  } else if (action === "restore") {
    if (!record.archivedAt) throw Error("Cette r\xE9servation n\u2019est pas dans la corbeille.");
    next.status = ["pending", "accepted", "cancelled", "rejected"].includes(record.previousStatus) ? record.previousStatus : "pending";
    delete next.archivedAt;
    delete next.previousStatus;
  } else {
    if (record.archivedAt) throw Error("Restaurez cette r\xE9servation avant de la modifier.");
    const statuses = { confirm: "accepted", pending: "pending", cancel: "cancelled", reject: "rejected" };
    if (!Object.hasOwn(statuses, action)) throw Error("Action inconnue.");
    next.status = statuses[action];
  }
  next.updatedAt = now;
  next.history = [...(Array.isArray(record.history) ? record.history : []).slice(-29), { action, at: now, previousStatus: record.status || null, status: next.status }];
  return next;
}
function presentReservation(kind, key, record, revision) {
  const gite = kind === "gite" ? key.split(":")[1] : Object.hasOwn(GITE_NAMES, record.gite) ? record.gite : null;
  return {
    id: key,
    kind,
    source: record.manualBlock ? "manual" : "site",
    manualBlock: record.manualBlock === true,
    resource: kind === "gite" ? GITE_NAMES[gite] || gite : gite ? `Bain nordique + sauna \xB7 ${GITE_NAMES[gite]}` : "Bain nordique + sauna",
    gite,
    name: typeof (record.customerName ?? record.clientName) === "string" ? record.customerName ?? record.clientName : "",
    email: typeof (record.customerEmail ?? record.clientEmail) === "string" ? record.customerEmail ?? record.clientEmail : "",
    phone: typeof record.customerPhone === "string" ? record.customerPhone : "",
    startDate: dateKey(kind === "gite" ? record.startDate : record.date),
    endDate: kind === "gite" ? dateKey(record.endDate) : null,
    hour: kind === "wellness" && Number.isInteger(record.hour) ? record.hour : null,
    price: kind === "gite" && Number.isFinite(record.price) ? record.price : null,
    status: record.status || "legacy",
    archivedAt: record.archivedAt || null,
    createdAt: record.createdAt || null,
    updatedAt: record.updatedAt || null,
    revision
  };
}

// src/supabase/functions/server/reservationAdmin.ts
function mountReservationAdmin(app2, { prefix: prefix2, db: db2, authorized: authorized2, fetchBlocks, readRules = async () => DEFAULT_BOOKING_RULES }) {
  async function readAll(kind) {
    const records = [];
    let expected;
    for (let offset = 0; offset < 5e4; offset += 500) {
      const { data, error, count } = await db2().from(TABLES[kind]).select("key,value", { count: "exact" }).like("key", "booking:%").order("key").range(offset, offset + 499);
      if (error || !Array.isArray(data) || count === null || expected !== void 0 && count !== expected) throw Error("Lecture incompl\xE8te des r\xE9servations. Actualisez la liste.");
      expected = count;
      records.push(...data);
      if (records.length === count) return records;
      if (data.length !== 500) throw Error("Liste incompl\xE8te des r\xE9servations.");
    }
    throw Error("La liste d\xE9passe la limite de chargement.");
  }
  const denied2 = (c) => c.json({ success: false, message: "Reconnectez-vous pour g\xE9rer les r\xE9servations." }, 401);
  async function checkExternal(gite, booking) {
    const blocks = await fetchBlocks(gite), start = dateKey(booking.startDate), end = dateKey(booking.endDate);
    if (!start || !end || end <= start) throw Error("Dates invalides");
    return blocks.some((block) => dateKey(block.startDate) < end && dateKey(block.endDate) > start);
  }
  async function checkWellnessLimit(booking, excludeKey = null) {
    if (booking.manualBlock || !booking.gite || !active(booking)) return false;
    const rows = await readAll("wellness");
    return rows.filter((row) => row.key !== excludeKey && active(row.value) && !row.value.archivedAt && !row.value.manualBlock && row.value.gite === booking.gite && dateKey(row.value.date) === booking.date).length >= (await readRules()).wellnessDailyHours;
  }
  app2.get(`${prefix2}/admin/reservations`, async (c) => {
    if (!await authorized2(c)) return denied2(c);
    try {
      const [gites, wellness] = await Promise.all([readAll("gite"), readAll("wellness")]);
      const reservations = await Promise.all([...gites.map((row) => ({ kind: "gite", ...row })), ...wellness.map((row) => ({ kind: "wellness", ...row }))].map(async (row) => presentReservation(row.kind, row.key, row.value, await digest(reservationFingerprint(row.value)))));
      const warnings = [];
      const external = await Promise.all(Object.keys(GITE_NAMES).map(async (gite) => {
        try {
          const blocks = await fetchBlocks(gite);
          return await Promise.all(blocks.map(async (block, index) => ({ id: `airbnb:${gite}:${await digest(JSON.stringify(block))}:${index}`, kind: "gite", source: "airbnb", resource: GITE_NAMES[gite], gite, name: "Blocage import\xE9 d\u2019Airbnb", email: "", phone: "", startDate: dateKey(block.startDate), endDate: dateKey(block.endDate), status: "accepted", archivedAt: null, price: null })));
        } catch {
          warnings.push(`Calendrier Airbnb de ${GITE_NAMES[gite]} indisponible : ses blocages ne peuvent pas \xEAtre affich\xE9s.`);
          return [];
        }
      }));
      return c.json({ success: true, reservations: [...reservations, ...external.flat()], warnings });
    } catch {
      return c.json({ success: false, message: "Impossible de charger toutes les r\xE9servations. Actualisez la liste." }, 503);
    }
  });
  app2.post(`${prefix2}/admin/reservations`, async (c) => {
    if (!await authorized2(c)) return denied2(c);
    try {
      const raw = await c.req.text();
      if (raw.length > 3e3) return c.json({ success: false, message: "Demande trop volumineuse." }, 413);
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return c.json({ success: false, message: "Demande invalide." }, 400);
      }
      const kind = body.kind;
      if (!Object.hasOwn(TABLES, kind)) return c.json({ success: false, message: "Type de r\xE9servation inconnu." }, 400);
      let booking;
      try {
        booking = adminReservationRecord(kind, body, null, null, await readRules());
      } catch (error) {
        return c.json({ success: false, message: error.message }, 400);
      }
      const id = `booking:${kind === "gite" ? booking.gite + ":" : ""}${crypto.randomUUID()}`;
      booking = { ...booking, id, status: "accepted", createdAt: (/* @__PURE__ */ new Date()).toISOString() };
      if (kind === "gite") {
        try {
          if (await checkExternal(booking.gite, booking)) return c.json({ success: false, message: "Ces dates sont bloqu\xE9es sur Airbnb." }, 409);
        } catch {
          return c.json({ success: false, message: "Airbnb indisponible : v\xE9rification impossible. Aucun blocage cr\xE9\xE9." }, 503);
        }
      } else if (await checkWellnessLimit(booking)) return c.json({ success: false, message: "Ce g\xEEte a d\xE9j\xE0 atteint deux heures ce jour-l\xE0." }, 409);
      const result = await db2().rpc("soulor_write_reservation", { p_kind: kind, p_key: id, p_expected: null, p_booking: booking });
      if (result.error) throw result.error;
      if (!result.data?.success) return c.json({ success: false, message: "Dates ou cr\xE9neau d\xE9j\xE0 occup\xE9s. Actualisez le calendrier." }, 409);
      return c.json({ success: true, reservation: presentReservation(kind, id, booking, await digest(reservationFingerprint(booking))) }, 201);
    } catch {
      return c.json({ success: false, message: "Enregistrement non confirm\xE9. Actualisez avant de r\xE9essayer." }, 503);
    }
  });
  app2.post(`${prefix2}/admin/reservations/:kind/:id`, async (c) => {
    if (!await authorized2(c)) return denied2(c);
    try {
      const kind = c.req.param("kind"), id = c.req.param("id");
      if (!Object.hasOwn(TABLES, kind) || !keyIsValid(kind, id)) return c.json({ success: false, message: "R\xE9servation inconnue." }, 404);
      const raw = await c.req.text();
      if (raw.length > 3e3) return c.json({ success: false, message: "Demande trop volumineuse." }, 413);
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return c.json({ success: false, message: "Demande invalide." }, 400);
      }
      const { data, error } = await db2().from(TABLES[kind]).select("value").eq("key", id).maybeSingle();
      if (error) throw error;
      const current = data?.value;
      if (!current) return c.json({ success: false, message: "R\xE9servation introuvable." }, 404);
      if (body.revision !== await digest(reservationFingerprint(current))) return c.json({ success: false, message: "Cette r\xE9servation a chang\xE9. Actualisez avant de recommencer." }, 409);
      let next;
      try {
        if (body.action === "edit") {
          if (current.archivedAt) throw Error("Restaurez cette r\xE9servation avant de la modifier.");
          next = adminReservationRecord(kind, body.changes, current, kind === "gite" ? id.split(":")[1] : null, await readRules());
          next.history = [...(Array.isArray(current.history) ? current.history : []).slice(-29), { action: "edit", at: (/* @__PURE__ */ new Date()).toISOString() }];
        } else next = applyAction(current, body.action, void 0, kind);
      } catch (error2) {
        return c.json({ success: false, message: error2.message }, 400);
      }
      if (kind === "gite" && active(next) && (body.action === "confirm" || body.action === "edit" || !active(current))) {
        try {
          if (await checkExternal(id.split(":")[1], next)) return c.json({ success: false, message: "Ces dates sont bloqu\xE9es sur Airbnb. La r\xE9servation n\u2019a pas \xE9t\xE9 modifi\xE9e." }, 409);
        } catch {
          return c.json({ success: false, message: "Impossible de v\xE9rifier Airbnb actuellement. Aucune confirmation ou restauration n\u2019a \xE9t\xE9 appliqu\xE9e." }, 503);
        }
      }
      if (kind === "wellness" && active(next) && (body.action === "edit" || body.action === "restore" || body.action === "confirm") && await checkWellnessLimit(next, id)) return c.json({ success: false, message: "Ce g\xEEte a d\xE9j\xE0 atteint deux heures ce jour-l\xE0." }, 409);
      const result = await db2().rpc("soulor_write_reservation", { p_kind: kind, p_key: id, p_expected: current, p_booking: next });
      if (result.error) throw result.error;
      if (!result.data?.success) return c.json({ success: false, message: result.data?.code === "conflict" ? "Le cr\xE9neau ou les dates sont maintenant occup\xE9s. Aucune modification appliqu\xE9e." : "Cette r\xE9servation a chang\xE9. Actualisez la liste." }, 409);
      return c.json({ success: true, reservation: presentReservation(kind, id, next, await digest(reservationFingerprint(next))) });
    } catch {
      return c.json({ success: false, message: "Enregistrement non confirm\xE9. Actualisez la liste avant de r\xE9essayer." }, 503);
    }
  });
}

// src/supabase/functions/server/index.tsx
var app = new Hono();
var prefix = "/make-server-66cb1054";
var table = "kv_store_66cb1054";
var documentKey = "cms:published";
var bucket = "soulor-site-media";
var db = () => createClient2(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
app.use("*", cors({ origin: "*", allowHeaders: ["Content-Type", "Authorization", "X-CMS-Session"], allowMethods: ["GET", "POST", "PUT", "OPTIONS"] }));
app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});
app.onError((error, c) => {
  console.error("CMS request failed:", error.name);
  return c.json({ success: false, message: "Le service de contenu est indisponible. Vos modifications ne sont pas publi\xE9es." }, 500);
});
app.get(`${prefix}/health`, (c) => c.json({ status: "ok", cmsVersion: 2 }));
async function readDocument() {
  return await get(documentKey);
}
async function readLegacyContent() {
  const values = await mget(CONTENT_KEYS);
  return Object.fromEntries(CONTENT_KEYS.map((key, index) => [key, values[index] ?? null]));
}
async function readPassword() {
  const stored = await get("admin_password");
  if (stored && stored !== "admin123") return stored;
  const configured = Deno.env.get("SITE_ADMIN_PASSWORD");
  return configured && configured.length >= 12 && configured !== "admin123" ? configured : null;
}
async function issueSession(version) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const authVersion = version || await get("cms:auth-version") || "initial";
  await set(`cms:session:${await digest(token)}`, { expiresAt: Date.now() + 2 * 60 * 60 * 1e3, authVersion });
  return token;
}
async function authorized(c) {
  const token = c.req.header("X-CMS-Session");
  if (!token || token.length > 100) return false;
  const session = await get(`cms:session:${await digest(token)}`);
  return !!session && session.expiresAt > Date.now() && session.authVersion === (await get("cms:auth-version") || "initial");
}
var denied = (c) => c.json({ success: false, message: "Votre connexion a expir\xE9. Reconnectez-vous pour publier." }, 401);
async function jsonBody(c, limit = 12e5) {
  const reader = c.req.raw.body?.getReader();
  if (!reader) throw new Error("Corps manquant");
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Contenu trop volumineux");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
app.get(`${prefix}/content`, async (c) => {
  const document = await readDocument();
  return c.json({ success: true, content: document?.content || await readLegacyContent(), revision: document?.revision ?? null });
});
app.post(`${prefix}/admin/login`, async (c) => {
  const ip = (c.req.header("x-forwarded-for") || "unknown").split(",")[0].trim();
  const key = `cms:login:${await digest(ip)}`;
  const attempt = await get(key);
  if (attempt?.blockedUntil > Date.now()) return c.json({ success: false, message: "Trop de tentatives. R\xE9essayez dans quinze minutes." }, 429);
  let body;
  try {
    body = await jsonBody(c, 2e3);
  } catch {
    return c.json({ success: false, message: "Demande invalide." }, 400);
  }
  const authVersion = await get("cms:auth-version") || "initial";
  const stored = await readPassword();
  if (!stored || stored === "admin123") return c.json({ success: false, message: "Un mot de passe administrateur personnel doit \xEAtre configur\xE9 dans Supabase." }, 503);
  if (!await passwordMatches(body.password, stored)) {
    const failures = attempt?.since > Date.now() - 9e5 ? (attempt.failures || 0) + 1 : 1;
    await set(key, { failures, since: failures === 1 ? Date.now() : attempt.since, blockedUntil: failures >= 5 ? Date.now() + 9e5 : 0 });
    return c.json({ success: false, message: "Mot de passe incorrect." }, 401);
  }
  if (typeof stored === "string") {
    const existing = await get("admin_password"), value = await passwordHash(stored);
    if (existing !== void 0 && existing !== "admin123" && !await passwordMatches(body.password, existing)) return denied(c);
    const query = existing === void 0 ? db().from(table).insert({ key: "admin_password", value }) : db().from(table).update({ value }).eq("key", "admin_password").eq("value", JSON.stringify(existing));
    const { error } = await query;
    if (error && error.code !== "23505") throw error;
    if (!await passwordMatches(body.password, await readPassword())) return denied(c);
  }
  await del(key);
  return c.json({ success: true, token: await issueSession(authVersion) });
});
app.post(`${prefix}/admin/logout`, async (c) => {
  const token = c.req.header("X-CMS-Session");
  if (token && token.length <= 100) await del(`cms:session:${await digest(token)}`);
  return c.json({ success: true });
});
app.post(`${prefix}/admin/change-password`, async (c) => {
  if (!await authorized(c)) return denied(c);
  let body;
  try {
    body = await jsonBody(c, 2e3);
    validateNewPassword(body.newPassword);
  } catch (error) {
    return c.json({ success: false, message: error.message }, 400);
  }
  if (!await passwordMatches(body.oldPassword, await readPassword())) return c.json({ success: false, message: "Ancien mot de passe incorrect." }, 401);
  await mset(["admin_password", "cms:auth-version"], [await passwordHash(body.newPassword), crypto.randomUUID()]);
  return c.json({ success: true, token: await issueSession() });
});
app.put(`${prefix}/admin/content`, async (c) => {
  if (!await authorized(c)) return denied(c);
  let body;
  try {
    body = await jsonBody(c);
    validateContent(body.content);
  } catch (error) {
    return c.json({ success: false, message: error.message }, 400);
  }
  const current = await readDocument();
  if ((current?.revision ?? null) !== body.revision) return c.json({ success: false, message: "Le site a \xE9t\xE9 modifi\xE9 ailleurs. Copiez vos changements puis rechargez le contenu avant de publier." }, 409);
  const revision = crypto.randomUUID();
  const previous = current ? [{ content: current.content, revision: current.revision, savedAt: current.savedAt }, ...(current.previous || []).slice(0, 2)] : [{ content: await readLegacyContent(), revision: null, savedAt: (/* @__PURE__ */ new Date()).toISOString() }];
  const document = { content: body.content, revision, savedAt: (/* @__PURE__ */ new Date()).toISOString(), previous };
  const client2 = db();
  if (current) {
    const { data, error } = await client2.from(table).update({ value: document }).eq("key", documentKey).eq("value->>revision", current.revision).select("key");
    if (error) throw error;
    if (!data?.length) return c.json({ success: false, message: "Une autre publication vient de terminer. Rechargez le contenu avant de publier." }, 409);
  } else {
    const { error } = await client2.from(table).insert({ key: documentKey, value: document });
    if (error?.code === "23505") return c.json({ success: false, message: "Une autre publication vient de terminer. Rechargez le contenu avant de publier." }, 409);
    if (error) throw error;
  }
  return c.json({ success: true, revision });
});
app.post(`${prefix}/admin/media`, async (c) => {
  if (!await authorized(c)) return denied(c);
  const reader = c.req.raw.body?.getReader();
  if (!reader) return c.json({ success: false, message: "Photo manquante." }, 400);
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 65e5) {
      await reader.cancel();
      return c.json({ success: false, message: "La photo doit peser moins de 6 Mo." }, 413);
    }
    chunks.push(value);
  }
  const form = await new Response(new Blob(chunks), { headers: { "Content-Type": c.req.header("content-type") } }).formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 6e6) return c.json({ success: false, message: "Choisissez une photo JPG, PNG ou WebP de moins de 6 Mo." }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer()), format = detectImage(bytes);
  if (!format) return c.json({ success: false, message: "Format non pris en charge. Utilisez JPG, PNG ou WebP." }, 400);
  const client2 = db();
  const { data: existing } = await client2.storage.getBucket(bucket);
  if (!existing) {
    const { error: error2 } = await client2.storage.createBucket(bucket, { public: true, fileSizeLimit: 6e6, allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] });
    if (error2 && !/exist/i.test(error2.message)) throw error2;
  }
  const path = `${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}/${crypto.randomUUID()}.${format.ext}`;
  const { error } = await client2.storage.from(bucket).upload(path, bytes, { contentType: format.mime, upsert: false });
  if (error) throw error;
  return c.json({ success: true, url: client2.storage.from(bucket).getPublicUrl(path).data.publicUrl });
});
mountReservationAdmin(app, { prefix, db, authorized, readRules: async () => (await readDocument())?.content?.bookingRules || DEFAULT_BOOKING_RULES, fetchBlocks: async (gite) => {
  const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/make-server-497309b8/bookings/${gite}`, { headers: { Authorization: `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}` }, cache: "no-store", signal: AbortSignal.timeout(12e3) });
  const data = await response.json();
  if (!response.ok || !data.success || !Array.isArray(data.bookings)) throw Error("Calendrier inaccessible");
  return data.bookings.filter((booking) => booking.source === "airbnb");
} });
Deno.serve(app.fetch);
