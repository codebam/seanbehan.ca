/**
 * The robots.txt body.
 *
 * A route rather than a file in public/, because the `Sitemap:` directive has
 * to be absolute and the two variants are served from different origins — a
 * static file could only ever name one of them, and pointing codebam.ca's
 * robots at seanbehan.ca's sitemap is worse than omitting the line.
 *
 * The body is built here rather than in the route so it can be unit-tested:
 * it used to emit two separate `User-agent: *` groups, which RFC 9309 says to
 * merge but not every crawler does. One group per user-agent is the shape they
 * all agree on.
 */
import { site, absolute } from './site';

/** SEO scrapers and backlink crawlers: bandwidth out, nothing back. */
const BLOCKED = [
	'SemrushBot',
	'SemrushBot-SA',
	'AhrefsBot',
	'dotbot',
	'rogerbot',
	'BLEXBot',
	'AspiegelBot',
	'ZoominfoBot',
	'Yandex',
	'MJ12bot',
	'Bytespider',
	'CCBot'
];

/**
 * Retrieval crawlers fetch a page to answer a person's question, unlike the
 * training crawlers that build a corpus. They are named explicitly so AI
 * clients and site-readiness checks can see the site is open to them.
 *
 * A named User-agent group replaces the wildcard group (RFC 9309), so every
 * group repeats the CMS exclusions or a retrieval bot would be allowed back
 * into /_emdash/ simply by being named. PerplexityBot also carries the
 * generic /api/ block from the recommended baseline.
 */
const RETRIEVAL: { label: string; agents: string[]; extra?: string[] }[] = [
	{ label: 'OpenAI retrieval', agents: ['OAI-SearchBot', 'ChatGPT-User'] },
	{ label: 'Anthropic retrieval', agents: ['Claude-SearchBot', 'Claude-User'] },
	{
		label: 'Perplexity retrieval',
		agents: ['PerplexityBot', 'Perplexity-User'],
		extra: ['Disallow: /api/']
	},
	{ label: 'Bing / Copilot', agents: ['Bingbot'] }
];

function retrievalGroup(label: string, agents: string[], extra: string[] = []): string {
	const groups = agents.map((bot) =>
		[
			`User-agent: ${bot}`,
			'Allow: /',
			'Allow: /_emdash/api/media/file/',
			'Disallow: /_emdash/',
			...extra
		].join('\n')
	);
	return `# ${label}\n${groups.join('\n\n')}`;
}

export function robotsTxt(): string {
	return `# ${site.name} — everything is crawlable by default; the blocks below are
# scrapers that cost bandwidth and send nothing back.
# The CMS is not content: its admin, API and preview routes have nothing a
# crawler should index and everything a crawler should stay out of. Public
# post media is the exception — it lives under the media file route and is
# embedded in published pages, so a longer Allow re-opens it (RFC 9309).
User-agent: *
Allow: /
Allow: /_emdash/api/media/file/
Disallow: /_emdash/
Disallow: /api/
Disallow: /admin/
Disallow: /checkout/
Disallow: /login/
Crawl-delay: 1

${RETRIEVAL.map((entry) => retrievalGroup(entry.label, entry.agents, entry.extra)).join('\n\n')}

${BLOCKED.map((bot) => `User-agent: ${bot}\nDisallow: /`).join('\n')}

Sitemap: ${absolute('/sitemap.xml')}
`;
}
