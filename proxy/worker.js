// Cloudflare Worker that proxies requests to the Anthropic API.
// Lets the content grader frontend make graded calls without exposing your API key.
//
// Required secret: ANTHROPIC_API_KEY (set via `wrangler secret put ANTHROPIC_API_KEY`)
// Optional secret: SHARED_PASSWORD (if set, callers must send `x-shared-password` header)
//
// CORS is restricted to ALLOWED_ORIGINS — edit the list below to your Pages hostname(s).
// Add localhost entries while developing.

const ALLOWED_ORIGINS = [
  "https://tarikdavis.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];

// Simple in-memory rate limit (per Worker instance, per IP). Cloudflare runs many instances,
// so this is a soft cap. For hard caps use Workers KV or Durable Objects.
const RATE_LIMIT = { windowMs: 60_000, maxRequests: 20 };
const ipBuckets = new Map();

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const corsOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(corsOrigin),
      });
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Use POST" }, 405, corsOrigin);
    }

    if (!ALLOWED_ORIGINS.includes(origin)) {
      return jsonResponse({ error: "Origin not allowed" }, 403, corsOrigin);
    }

    // Rate limit per IP
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (!checkRateLimit(ip)) {
      return jsonResponse({ error: "Rate limit exceeded — try again in a minute" }, 429, corsOrigin);
    }

    // Optional shared-password gate
    if (env.SHARED_PASSWORD) {
      const provided = request.headers.get("x-shared-password") || "";
      if (provided !== env.SHARED_PASSWORD) {
        return jsonResponse({ error: "Missing or invalid shared password" }, 401, corsOrigin);
      }
    }

    if (!env.ANTHROPIC_API_KEY) {
      return jsonResponse({ error: "Proxy not configured: ANTHROPIC_API_KEY secret missing" }, 500, corsOrigin);
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return jsonResponse({ error: "Invalid JSON body" }, 400, corsOrigin);
    }

    if (!body.model || !Array.isArray(body.messages)) {
      return jsonResponse({ error: "Body must include 'model' and 'messages'" }, 400, corsOrigin);
    }

    // Hard cap to prevent abuse
    if (typeof body.max_tokens !== "number" || body.max_tokens > 4096) {
      body.max_tokens = 4096;
    }

    let upstream;
    try {
      upstream = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
      });
    } catch (e) {
      return jsonResponse({ error: "Upstream fetch failed: " + e.message }, 502, corsOrigin);
    }

    // Pass through upstream status + body, but strip Anthropic response headers
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders(corsOrigin),
      },
    });
  },
};

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-shared-password",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonResponse(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(origin),
    },
  });
}

function checkRateLimit(ip) {
  const now = Date.now();
  const bucket = ipBuckets.get(ip) || { count: 0, windowStart: now };
  if (now - bucket.windowStart > RATE_LIMIT.windowMs) {
    bucket.count = 0;
    bucket.windowStart = now;
  }
  bucket.count++;
  ipBuckets.set(ip, bucket);

  // Cleanup old buckets occasionally to bound memory
  if (ipBuckets.size > 1000) {
    for (const [k, v] of ipBuckets.entries()) {
      if (now - v.windowStart > RATE_LIMIT.windowMs * 5) ipBuckets.delete(k);
    }
  }

  return bucket.count <= RATE_LIMIT.maxRequests;
}
