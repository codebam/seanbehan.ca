# MCP endpoint (`/mcp`)

`/mcp` is the site's public, stateless Streamable HTTP MCP server. It is
answered by `src/worker.ts` before the Astro middleware because MCP is a
protocol surface rather than a rendered page: it has its own no-store policy,
JSON-RPC errors and CORS rules. `src/lib/mcp/handler.ts` owns the transport and
`src/lib/mcp/tools.ts` owns the tool registry.

## Protocol versions

The server speaks MCP `2025-11-25`, `2025-06-18`, `2025-03-26` and
`2024-11-05` (`src/lib/mcp/protocol.ts`). A POST whose
`MCP-Protocol-Version` header names anything else is rejected with a 400
JSON-RPC error.

## Origin and security policy

- **Browser origins are allowlisted.** `seanbehan.ca`, `codebam.ca`, their
  `www` aliases and the request's own origin are reflected in
  `Access-Control-Allow-Origin` with `Vary: Origin`. Any other `Origin` gets a
  `403` before the body is read. Clients that send no `Origin` (normal
  non-browser MCP clients) are still served.
- **No wildcard CORS.** `Authorization` is not in
  `Access-Control-Allow-Headers`; it is only needed by non-browser clients for
  the `ask` tool.
- **Baseline headers on every answer:** `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, HSTS,
  `X-Frame-Options: DENY`, the site `Permissions-Policy`,
  `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`,
  `Cross-Origin-Opener-Policy: same-origin`,
  `Cross-Origin-Resource-Policy: same-origin` and `Cache-Control: no-store`.
  These are kept in step with `SECURITY_HEADERS` in `src/middleware.ts`.
- **`ask` is token-gated.** Retrieval tools (`search_content`, `get_entry`,
  `list_posts`, `get_resume`, `get_facts`) remain public. The Workers AI-backed
  `ask` tool requires a deployment secret:

  ```bash
  npx wrangler secret put MCP_ASK_TOKEN
  npx wrangler secret put MCP_ASK_TOKEN --env codebam
  ```

  Clients send `Authorization: Bearer <token>`. If `MCP_ASK_TOKEN` is unset the
  tool returns a tool error instead of calling the model. The per-IP limit of
  20 asks per hour remains as a second bound.

## Rate-limit storage

`src/lib/rateLimit.ts` hashes the caller-supplied bucket key (which includes
the visitor address and a route prefix) before writing `bucket_key` in D1:
HMAC-SHA-256 when `RATE_LIMIT_SALT` is set, SHA-256 otherwise. Set the secret on
both Workers so the hashes are keyed:

```bash
npx wrangler secret put RATE_LIMIT_SALT
npx wrangler secret put RATE_LIMIT_SALT --env codebam
```

Old windows are pruned deterministically on the once-a-minute Cron Trigger
(`* * * * *`) by `pruneRateLimits`, deleting rows older than
`RATE_LIMIT_RETENTION_SECONDS` (one hour, matching the longest window). Both
Workers share the database, so only the primary (`WORKER_ROLE=primary`) runs the
prune; the codebam mirror (`WORKER_ROLE=mirror`) skips it. No request-time
random sweep is used. The privacy policy discloses this short-lived rate-limit
table and its retention.

## Reserved asset paths

`/_headers`, `/_redirects`, `/_routes.json` and `/_worker.js` are reserved by
Cloudflare and listed in `public/.assetsignore` so Workers Assets does not serve
them; `src/worker.ts` returns a 404 with the baseline security headers for them
instead of letting them reach the page renderer.
