import { site } from './site';
import type { PostSummary } from './types';

/** Control characters illegal in XML 1.0 text and CDATA sections. */
// eslint-disable-next-line no-control-regex
const INVALID_XML_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g;

/**
 * Escape a string for safe interpolation into XML text or an attribute value.
 * Everything that is not wrapped in CDATA has to go through this, or a stray
 * ampersand in a tag, link or title breaks the feed.
 */
export function escapeXml(value: string): string {
	return value
		.replace(INVALID_XML_CHARS, '')
		.replace(/&/g, '\u0026amp;')
		.replace(/</g, '\u0026lt;')
		.replace(/>/g, '\u0026gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

/**
 * Make editor text safe for a CDATA section.
 *
 * A CDATA section ends at the first `]]>` regardless of what the surrounding
 * code intended, and a title or description is whatever the editor typed.
 * Splitting the terminator across two sections is the XML idiom; escaping
 * inside CDATA instead would double-escape entities that are already literal
 * text there. `content:encoded` cannot contain the sequence today because
 * renderBody escapes `>`, but the same call keeps it safe if that changes.
 */
export function escapeCdata(value: string): string {
	return value.replace(INVALID_XML_CHARS, '').replace(/\]\]>/g, ']]]]><![CDATA[>');
}

const RSS_PATH = '/rss.xml';

/**
 * Rewrite root-relative `src`/`href` in a post body to absolute URLs.
 *
 * A feed item is read somewhere else entirely — in a reader's own document, or
 * proxied through its server — so `/img/screenshot.webp` resolves against the
 * wrong origin or nothing at all, and the images simply did not appear. The
 * site's own pages want them relative, which is why this lives here and not in
 * the shared renderer.
 *
 * Protocol-relative (`//host/x`) is left alone: it is already absolute enough,
 * and prefixing the origin would corrupt it.
 */
function absolutizeMarkup(html: string, origin: string): string {
	// Single-URL attributes.
	let out = html.replace(/\b(src|href|poster)="\/(?!\/)/g, `$1="${origin}/`);
	// srcset is a comma-separated list of `URL [descriptor]` pairs, so each
	// root-relative entry in it needs the origin too.
	out = out.replace(
		/\bsrcset="([^"]*)"/g,
		(_attr, list: string) => `srcset="${list.replace(/(^|,\s*)\/(?!\/)/g, `$1${origin}/`)}"`
	);
	return out;
}

export function absolutizeUrls(html: string, origin: string): string {
	// Code samples are shown verbatim: a snippet containing src="/img/a.png"
	// must stay exactly that, not become a live URL. Split on <pre> and <code>
	// blocks and only rewrite the markup between them.
	return html
		.split(/(<pre\b[\s\S]*?<\/pre>|<code\b[\s\S]*?<\/code>)/gi)
		.map((part, index) => (index % 2 === 1 ? part : absolutizeMarkup(part, origin)))
		.join('');
}

const SITE_URL = site.url;
const SITE_TITLE = site.name;
const SITE_DESCRIPTION = `${site.name}'s website and blog`;

export const RSS_URL = `${SITE_URL}${RSS_PATH}`;

/** What tells one feed from another: the whole site, or a single tag. */
export interface FeedOptions {
	/** Path of this feed itself, for the atom self link. Defaults to /rss.xml. */
	path?: string;
	/** Channel title. Defaults to the site name. */
	title?: string;
	/** Channel description. Defaults to the site's own. */
	description?: string;
	/** Page the channel points at. Defaults to the site root. */
	link?: string;
}

/**
 * Build the whole RSS 2.0 document. `postHtml` maps a post's path (e.g.
 * `/posts/example`) to its rendered HTML, which becomes <content:encoded> so
 * readers show the full post rather than the one-line description.
 *
 * `options` is what the per-tag feeds vary: everything else about a topic feed
 * — the items, the escaping, the editor fields — is identical to the main one.
 */
export function generateRSSFeed(
	posts: PostSummary[],
	postHtml: Map<string, string>,
	options: FeedOptions = {}
): string {
	const selfUrl = `${SITE_URL}${options.path ?? RSS_PATH}`;
	// The feed is a function of the posts, so its build date is the newest
	// thing in it — not the render time, which would make every response
	// byte-different and defeat the edge cache for no reader benefit.
	const latest = posts.reduce((stamp, post) => {
		const activity = post.meta.updated ?? post.meta.date;
		return activity > stamp ? activity : stamp;
	}, '');
	const buildDate = latest ? new Date(latest).toUTCString() : new Date().toUTCString();
	return `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
	<channel>
		<atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />
		<title>${escapeXml(options.title ?? SITE_TITLE)}</title>
		<link>${escapeXml(options.link ? `${SITE_URL}${options.link}` : SITE_URL)}</link>
		<description>${escapeXml(options.description ?? SITE_DESCRIPTION)}</description>
		<language>en-CA</language>
		<!-- RSS wants an address here and readers show the name beside it. -->
		<managingEditor>${escapeXml(`${site.email} (${site.name})`)}</managingEditor>
		<webMaster>${escapeXml(`${site.email} (${site.name})`)}</webMaster>
		<lastBuildDate>${escapeXml(buildDate)}</lastBuildDate>
		${posts.map((post) => generateRSSItem(post, postHtml.get(post.path))).join('\n')}
	</channel>
</rss>`;
}

function generateRSSItem(post: PostSummary, html: string | undefined): string {
	const url = `${SITE_URL}${post.path}`;
	const categories = post.meta.tags.map((tag) => `<category>${escapeXml(tag)}</category>`).join('');
	return `<item>
		<guid isPermaLink="true">${escapeXml(url)}</guid>
		<title><![CDATA[${escapeCdata(post.meta.title)}]]></title>
		${post.meta.description ? `<description><![CDATA[${escapeCdata(post.meta.description)}]]></description>` : ''}
		<link>${escapeXml(url)}</link>
		<pubDate>${escapeXml(new Date(post.meta.date).toUTCString())}</pubDate>
		${categories}
		${html ? `<content:encoded><![CDATA[${escapeCdata(absolutizeUrls(html, SITE_URL))}]]></content:encoded>` : ''}
	</item>`;
}
