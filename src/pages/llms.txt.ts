/**
 * The site, briefed for a language model.
 *
 * `/llms.txt` as proposed at llmstxt.org (v2): a small markdown file an agent
 * reads before it starts fetching — what the site is, which pages matter, and
 * in what forms they answer. The forms are the news here: every post and CMS
 * page grew markdown and JSON siblings (src/lib/accept.ts and the suffixed
 * routes), so this file is where that machinery is written down for the only
 * audience that cannot see it in the rendered page.
 *
 * A route rather than a file in `public/` for the robots.txt reason: every
 * link has to be absolute, and the two variants split the site between them —
 * each origin names both halves from their canonical homes, and only the
 * title, the summary and the pointers to "this origin" follow the variant.
 * It is deliberately short: the spec's whole point is that the file earns its
 * place in a context window, and the detail lives behind the links.
 */
import type { APIRoute } from 'astro';
import { getEmDashCollection } from 'emdash';
import { getPosts } from '../lib/posts';
import { LEGAL_NAME, SITES, site } from '../lib/site';

/** Writing and services have one canonical origin, whatever door a request
    came in at. The handle origin keeps the project case studies. */
const WRITING = SITES.seanbehan.url;
const CODE = SITES.codebam.url;

/** How many recent posts to name. Enough to steer; small enough to stay in. */
const RECENT_LIMIT = 10;

/** CMS pages are added one at a time and are rare; the brief names them all. */
const PAGE_LIMIT = 50;

export const GET: APIRoute = async ({ cache }) => {
	const { posts, cacheHint } = await getPosts({ includeBodies: false });
	// CMS pages are the other collection whose entries answer in three forms;
	// see the Pages section below for why they are fetched but not always named.
	const { entries: cmsEntries, cacheHint: pagesHint } = await getEmDashCollection('pages', {
		status: 'published',
		orderBy: { updated_at: 'desc' },
		limit: PAGE_LIMIT
	});
	if (cache?.enabled) {
		cache.set(cacheHint);
		cache.set(pagesHint);
	}
	if (cmsEntries.length === PAGE_LIMIT) {
		console.warn(
			`[llms.txt] pages query hit PAGE_LIMIT (${PAGE_LIMIT}); older pages are omitted from the brief`
		);
	}

	/** Entries with a slug; a page without one has no URL to name. */
	const cmsPages = cmsEntries.filter((page) => page.id);

	const recent = posts
		.slice(0, RECENT_LIMIT)
		.map((post) => {
			const when = post.meta.date.slice(0, 10);
			const tags = post.meta.tags.length ? ` Tagged ${post.meta.tags.join(', ')}.` : '';
			return `- [${post.meta.title}](${WRITING}${post.path}.md): ${when}.${tags}`;
		})
		.join('\n');

	/**
	 * An agent cannot enumerate `/pages/<slug>` — there is no index route, and
	 * the only listing is the sitemap — so the brief names the namespace only
	 * when a published page is behind it, and lists those pages when it does.
	 * Naming a pattern with no discoverable member is the same over-promise the
	 * fetch section was rewritten to avoid.
	 */
	const cmsClause = cmsPages.length
		? ', and every CMS page (`/pages/<slug>`, listed under **Pages**)'
		: '';

	const pagesSection = cmsPages.length
		? `## Pages

CMS pages are written in the admin rather than the repository — the site's own
pages are templates — and each is a stored entry served at \`/pages/<slug>\` on
the writing origin, answering in the same three forms as a post. Published:

${cmsPages.map((page) => `- [${page.data.title}](${WRITING}/pages/${page.id}.md)`).join('\n')}

`
		: '';

	const body = `# ${site.name}

> ${site.description}

${WRITING} is the writing and services home of ${LEGAL_NAME} — posts,
pages, the résumé, and everything priced or legal (services
and the policies that govern them). ${CODE} is the handle's portfolio — the
open-source project case studies. One repository, one database, two front
doors: each origin answers requests for the other's sections with a 301 to the
canonical URL, so follow redirects rather than guessing which door serves what.

How to fetch this site:

- Entries that live in the database answer in three forms of one stored
  source: the HTML page, a markdown document, and JSON. That is every post
  (\`/posts/<slug>\`)${cmsClause}. Append \`.md\` or
  \`.json\` to the entry's URL, or request it with \`Accept: text/markdown\` or
  \`Accept: application/json\`. HTML stays the answer for browsers, for
  \`*/*\`, and for any client that does not name a format — there is no
  user-agent sniffing to trip over.
- The home page answers in markdown too: request \`/\` with
  \`Accept: text/markdown\` (or fetch \`/index.md\`). Everything else is HTML
  only, and appending a suffix is a 404 rather than a variant. The other
  section pages — \`/about\`, \`/contact\` and \`/links\`, plus \`/services\` and
  the legal pages on the writing origin and \`/projects\` on the handle origin —
  are hand-written templates with no stored entry behind them; the archive
  \`/posts\` and the tag index \`/posts/tags\` are navigation over the entries. A
  post's markdown and JSON hang off the post's own URL, never the archive's.
  The home page and the résumé are the section pages that also answer as
  documents (below).
- The markdown forms open with a metadata header (canonical URL, author,
  published and updated dates, tags, reading time) and carry the body with
  fenced code and absolute image URLs. The JSON forms hold the same facts as
  fields, the markdown body in \`content\`, and the page's heading anchors in
  \`sections\`.
- Content pages advertise their alternates with \`<link rel="alternate">\` and
  this file with \`<link rel="describedby">\`.
- The RSS feed carries the full text of recent posts in \`content:encoded\`,
  which answers questions about the corpus in one request rather than ten.
- Unpublished drafts appear in no list, feed or file here; a draft's URL
  answers 404 unless requested with a valid preview token or an editor
  session, and preview responses are noindex and no-store.

## Asking with MCP

A read-only MCP server answers from the same published content, at
${WRITING}/mcp — Streamable HTTP, POST, no session. Its
tools are \`search_content\`, \`get_entry\`, \`list_posts\`, \`get_resume\`,
\`get_facts\` and \`ask\`; the first five tools retrieve and need no authentication, and \`ask\` returns a grounded
answer with the source URLs it used. ask requires an Authorization: Bearer token and is disabled when the deployment has no ask token. Prefer the retrieval tools when a quote or
a URL has to be exact. This is a complete request; a tools/call is answered
without a prior initialize:

\`\`\`bash
curl -s ${WRITING}/mcp -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_content","arguments":{"query":"NixOS"}}}'
\`\`\`

## Hiring, Advisory & Résumé

${LEGAL_NAME} (@codebam) is ${site.jobTitle} in Ontario, Canada${site.availability ? ' — open to ' + site.availability.detail : ''}. Core discipline: hierarchical multi-agent orchestration, tiered model routing, deterministic verification gates, NixOS fleets, Rust/Blood Wayland compositors, and Cloudflare Workers/MCP systems.

- [Résumé (HTML)](${WRITING}/resume): inline résumé, operating profile, and download links.
- [Résumé (Markdown)](${WRITING}/resume.md): source document the HTML page, PDF, and plain text are generated from.
- [Résumé (PDF)](${WRITING}/resume.pdf): print-ready résumé.
- [Résumé (Plain text)](${WRITING}/resume.txt): ATS-friendly plain-text résumé.
- [Advisory & Services](${WRITING}/services): multi-agent orchestration, MCP/tool infrastructure, verification gates, and architectural builds.
- [Contact](${site.url}/contact): email (${site.email})${site.showResume ? ', LinkedIn' : ''}, GitHub, and public channels.

## Writing

- [All posts](${WRITING}/posts): the archive, newest first, with full-text search over it.
- [Post feed](${WRITING}/rss.xml): recent posts with full text, HTML.
- [Tags](${WRITING}/posts/tags): the topic index with counts; each tag has its own feed under ${WRITING}/posts/tag/.
- [Search](${WRITING}/search.json): ranked slugs for a query in \`?q=\`; words are matched over titles, descriptions, tags and bodies.

${pagesSection}## Work

- [Projects](${CODE}/projects): case studies of the control plane and the shipped open-source systems it produces — including the Declarative Agent Fleet (multi-host NixOS fleet, tiered model routing, parallel git-worktree waves, XERJ + Obsidian dual memory), Artery & Vein (zero-Rust Blood Wayland compositor and native compositor library), Viewport & viewport-vulkan (Rust Wayland compositor across 6 browser engines with custom HDR/blur Vulkan renderer), Matrix Workers (Cloudflare Workers homeserver with v1.20 protocol work, Sliding Sync, verified matrix.org federation across room versions 1–12, and a 45,000-test suite), and @codebam/cf-workers-telegram-bot (214 forks, 120 npm releases, ~3,300 monthly downloads).
- [Advisory & Services](${WRITING}/services): multi-agent orchestration workflows, MCP & memory infrastructure, verification gates, and custom production builds.
- [Legal](${WRITING}/legal): the privacy policy.

## Recent writing

${recent}

## Optional

- [Sitemap for this origin](${site.url}/sitemap.xml): every indexable URL it serves.
- [Sitemap for the other origin](${site.id === 'codebam' ? WRITING : CODE}/sitemap.xml): the same, across.
- [robots.txt](${site.url}/robots.txt): crawl rules — everything is open apart from the admin, and the few scrapers that take without giving back.
- [Home page (Markdown)](${site.url}/index.md): the front page as a markdown brief.
`;

	return new Response(body, {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': 'public, max-age=3600'
		}
	});
};
