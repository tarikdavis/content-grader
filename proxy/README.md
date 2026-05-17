# Content Grader Proxy

A Cloudflare Worker that proxies grading requests from the Content Grader frontend to the Anthropic API. Lets colleagues use the tool without each needing their own API key, while your key stays as a server-side secret.

## What it does

- Accepts POST requests from allowed origins (your GitHub Pages URL + localhost for dev).
- Forwards to `api.anthropic.com/v1/messages` with the server-side API key.
- Optional shared-password gate so only people you've told can use it.
- Rate-limits per IP to cap runaway usage.
- Caps `max_tokens` at 4096 to prevent abuse.

## Setup

You need a free Cloudflare account. Wrangler is Cloudflare's CLI for deploying Workers.

```bash
# 1. Install wrangler (one-time)
npm install -g wrangler

# 2. Log in to Cloudflare
wrangler login

# 3. From this proxy/ directory, set your secrets
cd proxy
wrangler secret put ANTHROPIC_API_KEY
# paste your sk-ant-... key when prompted

# Optional: gate the proxy with a shared password
# Anyone using the frontend will need to type this once.
wrangler secret put SHARED_PASSWORD
# paste a password when prompted (e.g. a UUID, easy to share via 1Password)

# 4. Deploy
wrangler deploy
```

Wrangler will print the URL it deployed to, e.g. `https://content-grader-proxy.tarikdavis.workers.dev`. Copy that — you'll paste it into the Content Grader's Settings → AI grading → Proxy URL.

## Allowed origins

Edit the `ALLOWED_ORIGINS` array at the top of `worker.js` if you want to allow more origins (e.g. your local dev port or a custom domain). Then redeploy with `wrangler deploy`.

## Rate limits

Default is 20 requests per IP per minute. Tweak `RATE_LIMIT` in `worker.js`. The free tier covers 100,000 Worker invocations per day — well above what one team would use.

## Costs

- Cloudflare Worker: free tier (100k req/day).
- Anthropic API: you pay per token at the standard rate. With the proxy, **all usage goes against your Anthropic account.** Set spend alerts at console.anthropic.com.

## Rotating the key

```bash
wrangler secret put ANTHROPIC_API_KEY   # paste a new key, the old one is replaced
```

No redeploy needed — secrets are read at runtime.

## Tearing it down

```bash
wrangler delete content-grader-proxy
```

That removes the Worker. The URL goes 404. Colleagues lose access immediately.
