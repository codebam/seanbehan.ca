# Improvement backlog

The site started polished (seanbehan.ca, 2026-08-18): SEO, structured data,
feeds, images, bundles, a11y, dual-variant identity, CI. The bulk of those
items was fixed that round and is now out of this file so it does not mislead
the next reader — the turn-by-turn history lives in git. What remains open
below.

## Status

Closed 2026-08-24: the site moved off SvelteKit and markdown files onto EmDash,
so posts are edited in an admin panel and rendered per request from D1. The
generated social cards became a route rather than a build step, which is what
closes the staleness half of the first item below.

Superseded Nov 2026: `twitter:site` / `twitter:creator` were added on
2026-08-22 and later dropped because the `@seanwbehan` handle appears nowhere
else on the site (see ROADMAP.md).

## Open

- A generated card is one layout for every post. A post can set its own
  featured image, but nothing yet renders a card that varies by tag or series.
- The service worker did not come across from the SvelteKit site. It cached
  static assets for repeat visits; with pages rendered per request and held at
  the edge, it would now have to decide what a stale page is worth, and that is
  a design question rather than a port.
- Content changes are purged on publish, on saving a published entry, and on
  unpublish/restore by `src/plugins/site-seo.ts`; the Worker's 60-second HTML
  window remains the fallback when the purge token is absent or the API fails.
- One copy button per code block; a reader must open a block to copy it. A
  block that copies on hover-keep, without JS, would need no button at all.
