/**
 * One social card per post, drawn on demand.
 *
 * Every post used to share the site's author photo as its og:image, so a link
 * to any of them looked identical in a timeline. A card carries the title,
 * which is the only thing that distinguishes one link from another.
 *
 * On the SvelteKit site these were PNGs a build script wrote from the markdown
 * frontmatter. The titles live in D1 now and can change without a deploy, so a
 * card generated at build time would be a picture of what a post used to be
 * called. It is rendered here instead — satori lays the text out from the two
 * font files we hand it and resvg rasterises the result, both as WASM the
 * Worker can run.
 *
 * Cards are only ever fetched by a scraper, which re-reads them when the page
 * changes rather than on a schedule, so the response is cached for a month.
 * There are two stores, and each needs its own policy to answer:
 *
 *  - The Worker's Cache API keeps the rendered PNG for the month. The route's
 *    `max-age` becomes the stored TTL and `X-Edge-Browser-Cache-Control` puts
 *    the browser-facing value back on a HIT; measured live, the second GET is
 *    `X-Edge-Cache: HIT`, so satori and resvg do not run again.
 *  - Cloudflare's zone cache only holds a Worker response for a path its Cache
 *    Rule marks eligible. The rule that shipped matched extensionless and
 *    .html paths only, so a card always reported `cf-cache-status: BYPASS` and
 *    every request still woke the Worker; a cold card's Cache API write is not
 *    visible to a request that arrives before it propagates either, so a
 *    scraper's immediate retry can render twice. tools/cloudflare/cache-rule.sh
 *    writes a host-scoped rule for `/og/<slug>.png` as well now; that takes
 *    effect when the zone rule is applied, not at deploy time.
 *
 * The renderer is satori 0.32, the version `@cf-wasm/satori` declares, and on a
 * Worker it has to stay there. From 0.33.0 satori shapes text with harfbuzzjs,
 * whose Emscripten glue reads `self.location.href` the moment it is imported
 * and compiles its wasm at runtime; a Worker has neither a location nor
 * runtime wasm compilation, so every card 500s before it draws (vercel/satori
 * #878, fix still unmerged in #931). That is why the satori override that
 * closed CVE-2026-94545 is gone: the advisory is about attacker-controlled
 * style values reaching the generated SVG, while this route passes only
 * CMS-authored titles and tags as text and returns a PNG.
 */

import type { APIRoute } from 'astro';
import { ImageResponse } from '@cf-wasm/og';
import { env } from 'cloudflare:workers';
import { decodeSlug, getEmDashEntry } from 'emdash';
import { featuredProjects } from '../../lib/projects';
import { MATERIALS } from '../../lib/materials';
import { site } from '../../lib/site';
import { displayTag } from '../../lib/tags';

const WIDTH = 1200;
const HEIGHT = 630;

// Control-Plane Editorial social card palette — Architectural Chalk ground,
// crisp white panel, graphite ink, and Signal Vermilion marks.
const BG = '#f7f6f2';
const SURFACE = '#ffffff';
const TEXT = '#111216';
const MUTED = '#4d515e';
const ACCENT = '#c1350e';
const SIGNAL = '#e5481f';
const LINE = '#d6d3c9';

/**
 * Long titles step down a size rather than wrapping into a fourth line, which
 * is where the card stops reading as a headline. The thresholds are character
 * counts because the card is one line of copy at a known width — measuring the
 * string properly would mean shaping it twice.
 */
const titleSize = (title: string) => (title.length > 68 ? 56 : title.length > 40 ? 68 : 82);

interface Card {
	title: string;
	tagLine: string;
	host: string;
	/**
	 * The hero's material-study grid, drawn as a chip row between the title
	 * and the footer. Only the hiring variant's site card carries it: the
	 * card is the first thing an employer sees of the site, and the grid is
	 * the site's most specific image of what this person builds. The handle
	 * variant's card keeps the plain composition.
	 */
	materials?: ReadonlyArray<{ name: string; use: string }>;
}

/**
 * The material chips: name over use, on the card's own paper surface. Satori
 * shapes text from the two font files it is handed and there is no bold cut
 * of Inter here, so the name leads by size and colour rather than weight.
 */
const materialChips = (materials: ReadonlyArray<{ name: string; use: string }>) => ({
	type: 'div',
	props: {
		style: {
			display: 'flex',
			gap: 12,
			fontFamily: 'Inter'
		},
		children: materials.map((material, idx) => ({
			type: 'div',
			props: {
				style: {
					display: 'flex',
					flexDirection: 'column',
					flex: 1,
					background: SURFACE,
					border: `1px solid ${LINE}`,
					borderTop: `3px solid ${idx === 0 ? SIGNAL : LINE}`,
					padding: '12px 16px'
				},
				children: [
					{
						type: 'div',
						props: {
							style: { display: 'flex', fontSize: 21, color: TEXT },
							children: material.name
						}
					},
					{
						type: 'div',
						props: {
							style: { display: 'flex', fontSize: 15, color: MUTED, marginTop: 4 },
							children: material.use
						}
					}
				]
			}
		}))
	}
});

const card = (post: Card) => ({
	type: 'div',
	props: {
		style: {
			width: '100%',
			height: '100%',
			display: 'flex',
			flexDirection: 'column',
			justifyContent: 'space-between',
			background: BG,
			padding: '64px 72px',
			borderTop: `14px solid ${SIGNAL}`
		},
		children: [
			{
				type: 'div',
				props: {
					style: { display: 'flex', fontFamily: 'Inter', fontSize: 30, color: MUTED },
					children: site.name
				}
			},
			{
				type: 'div',
				props: {
					style: {
						display: 'flex',
						fontFamily: 'Newsreader',
						fontSize: titleSize(post.title),
						lineHeight: 1.16,
						color: TEXT,
						// Pixels, not `ch`: satori does not implement font-relative
						// lengths and silently resolves them to something far narrower,
						// which wrapped every title to two or three words a line.
						maxWidth: 940
					},
					children: post.title
				}
			},
			...(post.materials ? [materialChips(post.materials)] : []),
			{
				type: 'div',
				props: {
					style: {
						display: 'flex',
						justifyContent: 'space-between',
						alignItems: 'center',
						background: SURFACE,
						borderTop: `2px solid ${LINE}`,
						borderRadius: 2,
						padding: '20px 24px',
						fontFamily: 'Inter',
						fontSize: 26,
						color: MUTED
					},
					children: [
						{
							type: 'div',
							props: { style: { display: 'flex', color: ACCENT }, children: post.tagLine }
						},
						{ type: 'div', props: { style: { display: 'flex' }, children: post.host } }
					]
				}
			}
		]
	}
});

/**
 * Project pages are hand-written templates, not CMS entries, so
 * their cards come from the same static modules those pages render. The slug
 * is the URL segment the pages pass to `Base image=`, and deriving the title
 * here means a rename moves the card with it instead of leaving a stale
 * drawing behind.
 */
function staticCardPayload(slug: string, host: string): Card | undefined {
	const project = featuredProjects.find((candidate) => candidate.slug === slug);
	if (!project) return undefined;
	return {
		title: project.title,
		tagLine: `${project.language} · ${project.since}`,
		host
	};
}

/**
 * Newsreader for the title, Inter for everything else — the site's own
 * pairing, but the static @fontsource cuts rather than the variable files the
 * site serves: satori reads the `fvar` table of a variable font wrong and
 * throws, and a card needs one weight of each face anyway. `.woff` rather than
 * `.woff2` because satori reads ttf, otf and woff.
 *
 * The title stays in the serif because a share card is a headline to be read;
 * the metadata remains in Inter, and there is no bold cut of Inter here to set
 * the title in.
 */
async function fonts(origin: string) {
	/*
	 * Read through the ASSETS binding, not by fetching the site's own URL. A
	 * deployed Worker asking for its own hostname leaves the datacentre and comes
	 * back through the edge, which Cloudflare refuses as a subrequest loop — the
	 * cards worked in dev and 500'd in production for exactly that reason. The
	 * binding hands back the same file without a network hop.
	 *
	 * The binding comes from `cloudflare:workers` rather than
	 * `Astro.locals.runtime.env`, which Astro 6 removed.
	 */
	const load = async (file: string) => {
		const url = new URL(`/fonts/${file}`, origin);
		const res = await env.ASSETS.fetch(url);
		if (!res.ok) throw new Error(`og: ${file} is not being served (${res.status})`);
		return res.arrayBuffer();
	};

	const [inter, newsreader] = await Promise.all([
		load('og-inter.woff'),
		load('og-newsreader.woff')
	]);

	return [
		{ name: 'Inter', data: inter, weight: 400 as const, style: 'normal' as const },
		{ name: 'Newsreader', data: newsreader, weight: 400 as const, style: 'normal' as const }
	];
}

export const GET: APIRoute = async ({ params, url, cache }) => {
	const slug = decodeSlug(params.slug ?? '');
	if (!slug) return new Response('Not found', { status: 404 });
	const host = site.url.replace(/^https?:\/\//, '');

	let payload: Card;

	// Project pages have no D1 entry to look up — they are static
	// templates — so they are answered before the database is touched. That is
	// what lets a card be generated on a cold Worker with no content around.
	const staticCard = staticCardPayload(slug, host);
	if (staticCard) {
		payload = staticCard;
	} else if (slug === 'site') {
		payload = {
			title:
				site.id === 'seanbehan'
					? 'I design systems and direct the agents that build them.'
					: 'Shipped in the open by orchestrated agents.',
			tagLine: site.ogDescription,
			host,
			...(site.id === 'seanbehan' ? { materials: MATERIALS } : {})
		};
	} else {
		// With a valid preview token, drafts get a card too: a shared preview
		// link should look like the rest of the site. Without one EmDash
		// returns no entry and this 404s.
		const { entry, cacheHint } = await getEmDashEntry('posts', slug);
		// The card is a rendering of the entry, so it belongs to the entry's
		// tags: a purge for that post should take its card with it.
		if (cache?.enabled) cache.set(cacheHint);
		if (!entry?.data.title) return new Response('Not found', { status: 404 });

		const tags = ((entry.data.terms?.tag ?? []) as { slug: string }[])
			.slice(0, 3)
			.map((term) => displayTag(term.slug));

		payload = {
			title: entry.data.title,
			tagLine: tags.join(' · '),
			host
		};
	}

	return new ImageResponse(card(payload) as never, {
		width: WIDTH,
		height: HEIGHT,
		fonts: await fonts(url.origin),
		headers: { 'Cache-Control': 'public, max-age=2592000, s-maxage=2592000' }
	});
};
