import { createHash, timingSafeEqual } from "node:crypto";

const opensAt = "2026-12-29T00:00:00.000Z";
const bookKey = "waliyah:birthday:2026:postcards";
const suggestionKey = "waliyah:birthday:2026:gift-suggestions";

function textField(value, limit, label) {
  if (typeof value !== "string") throw new Error(label + " is required.");
  const clean = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
  if (!clean || [...clean].length > limit) throw new Error(`${label} must be between 1 and ${limit} characters.`);
  return clean;
}

function postcardFromRequest(request) {
  if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
    throw new Error("Please submit your postcard through the birthday page.");
  }

  const body = request.body;
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  if (!raw || Buffer.byteLength(raw) > 8192) throw new Error("The postcard is too long.");
  const input = typeof body === "string" ? JSON.parse(body) : body;
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Please enter a valid postcard.");
  if (typeof input.requestId !== "string" || !/^[a-f0-9]{32}$/.test(input.requestId)) {
    throw new Error("Please reload the birthday page and try again.");
  }
  if (!["wish", "dua", "memory", "guest"].includes(input.kind)) throw new Error("Choose a guest signature, birthday wish, dua or memory.");
  const message = input.kind === "guest" && typeof input.message === "string" && !input.message.trim()
    ? "" : textField(input.message, 500, "Your message");

  return {
    id: input.requestId,
    name: textField(input.name, 60, "Your name"),
    kind: input.kind,
    message,
    createdAt: new Date().toISOString()
  };
}

function optionalText(value, limit, label) {
  return value === undefined || typeof value === "string" && !value.trim() ? "" : textField(value, limit, label);
}

function suggestionFromRequest(request) {
  if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
    throw new Error("Please submit your suggestion through the wishlist.");
  }
  const body = request.body;
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  if (!raw || Buffer.byteLength(raw) > 8192) throw new Error("The suggestion is too long.");
  const input = typeof body === "string" ? JSON.parse(body) : body;
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      typeof input.requestId !== "string" || !/^[a-f0-9]{32}$/.test(input.requestId)) {
    throw new Error("Please reload the wishlist and try again.");
  }
  const link = optionalText(input.link, 500, "Shopping link");
  if (link) {
    let url;
    try { url = new URL(link); } catch { throw new Error("Enter a valid shopping link beginning with https:// or http://."); }
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
      throw new Error("Enter a valid shopping link beginning with https:// or http://.");
    }
  }
  return {
    id: input.requestId,
    name: textField(input.name, 60, "Your name"),
    gift: textField(input.gift, 120, "Gift idea"),
    budget: optionalText(input.budget, 60, "Estimated price"),
    link,
    note: optionalText(input.note, 500, "Your note"),
    createdAt: new Date().toISOString()
  };
}

async function redisCommand(command) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Guestbook storage isn't configured.");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(9000)
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error("Unable to access guestbook storage.");
  return result.result;
}

function parseRecords(result) {
  // The REST API normally returns alternating hash keys and values.
  const values = Array.isArray(result) ? result.filter((_, index) => index % 2 === 1) : Object.values(result || {});
  return values.map(value => typeof value === "string" ? JSON.parse(value) : value)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt) || second.id.localeCompare(first.id));
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (!["GET", "POST"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not supported." });
  }

  const view = request.query?.view || new URL(request.url || "/", "http://localhost").searchParams.get("view");
  const adminView = view === "admin";
  const suggestionView = view === "suggestions";
  if (adminView) {
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      return response.status(405).json({ error: "Method not supported." });
    }

    const password = process.env.GUESTBOOK_ADMIN_PASSWORD;
    if (!password) return response.status(503).json({ error: "Organizer access is not configured on this server." });
    const supplied = request.headers["x-guestbook-admin"];
    if (typeof supplied !== "string" || supplied.length > 256 || !supplied) {
      return response.status(401).json({ error: "Enter the organizer password." });
    }

    const expectedHash = createHash("sha256").update(password).digest();
    const suppliedHash = createHash("sha256").update(supplied).digest();
    if (!timingSafeEqual(expectedHash, suppliedHash)) {
      return response.status(401).json({ error: "The organizer password is incorrect." });
    }
  }

  if (suggestionView) {
    // Suggestions are submitted publicly but only read through the authenticated organizer view.
    if (request.method === "GET") return response.status(200).json({ suggestionsAvailable: true });
    let suggestion;
    try {
      suggestion = suggestionFromRequest(request);
    } catch (error) {
      return response.status(400).json({ error: error.message });
    }
    try {
      await redisCommand(["HSETNX", suggestionKey, suggestion.id, JSON.stringify(suggestion)]);
      return response.status(200).json({ saved: true });
    } catch (error) {
      console.error("Waliyah gift suggestion:", error.message);
      return response.status(503).json({ error: "Your gift suggestion could not be saved. Please try again." });
    }
  }

  let postcard = null;
  if (request.method === "POST") {
    try {
      postcard = postcardFromRequest(request);
    } catch (error) {
      return response.status(400).json({ error: error.message });
    }
  }

  try {
    if (postcard) {
      // HSETNX makes retries and simultaneous submissions safe without a separate lock.
      await redisCommand(["HSETNX", bookKey, postcard.id, JSON.stringify(postcard)]);
    }
    const unlocked = Date.now() >= Date.parse(opensAt);

    // Keep the actual messages in the database until the book opens.
    const canReadMessages = unlocked || adminView;
    const result = canReadMessages ? await redisCommand(["HGETALL", bookKey]) : await redisCommand(["HLEN", bookKey]);
    const messages = canReadMessages ? parseRecords(result) : [];
    const count = canReadMessages ? messages.length : Number(result);

    const suggestions = adminView ? parseRecords(await redisCommand(["HGETALL", suggestionKey])) : undefined;
    return response.status(200).json({
      count, unlocked, opensAt, messages,
      ...(postcard ? { saved: true } : {}),
      ...(adminView ? { admin: true, suggestions } : {})
    });
  } catch (error) {
    console.error("Waliyah guestbook:", error.message);
    return response.status(503).json({ error: "The birthday book is temporarily unavailable. Please try again." });
  }
}
