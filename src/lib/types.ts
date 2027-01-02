/**
 * Types shared across the site's own code.
 *
 * The content types the CMS owns — posts, pages, taxonomy terms — are
 * generated into `.emdash/types.ts` from the live schema and imported from
 * `emdash` itself, so nothing here restates them. What is left is the handful
 * of things the site defines outside the database: the featured projects, and
 * the shape the post views pass around.
 */

import type { ImageMetadata } from 'astro';

export interface FeaturedProject {
	/** Stable URL segment under /projects. */
	slug: string;
	/**
	 * Repository name under github.com/codebam. Left out for work that is not
	 * on GitHub — a row for it still earns its place on the strength of what it
	 * does, and the source link and star count simply do not appear.
	 */
	repo?: string;
	/** Year the work started. Refreshed from the repo for what has one. */
	since: string;
	title: string;
	description: string;
	language: string;
	stars: number;
	/**
	 * The one verifiable outcome the card leads with — a number, a live
	 * deployment, or a test result, drawn from the same facts as the
	 * highlights. It is the receipt the description explains; nothing here
	 * may claim what the rest of the row does not show.
	 */
	outcome?: string;
	/** Live deployment or install link, where one exists */
	homepage?: string;
	homepageLabel?: string;
	/** Presentation image used on the home page and project case study. */
	mockup: ImageMetadata;
	/**
	 * Looping preview video for the home page card, in the two formats the
	 * card's lazy loader offers in order. The mockup above stays the poster and
	 * the JS-off fallback, so a card without a video is still a complete card.
	 */
	video?: { webm: string; mp4: string };
	/** Plate colour behind the fully contained image, including any letterboxing. */
	mockupBackground: string;
	mockupAlt: string;
	tags: string[];
	challenge: string;
	architecture: string[];
	highlights: string[];
}

/** One linkable section heading within a post body. */
export interface Heading {
	/** The id on the heading element, and the fragment that reaches it. */
	id: string;
	text: string;
	/**
	 * The level the heading renders at, after `prepareBody` has re-based the
	 * body so its shallowest heading is an `h2`. 2 is a section; anything
	 * deeper is a subsection, and is indented under one in the contents list.
	 */
	level: number;
}

/**
 * A post as the list views need it: enough to draw a row, without the body.
 *
 * Built from an EmDash entry in `src/lib/posts.ts` rather than passed straight
 * through, so the templates keep reading `meta.date` and `meta.tags` the way
 * they did when the posts were markdown files.
 */
export interface PostSummary {
	/** Site path, e.g. `/posts/nixos`. */
	path: string;
	slug: string;
	meta: {
		title: string;
		date: string;
		updated?: string;
		description?: string;
		tags: string[];
		draft: boolean;
		image?: string;
	};
	/** Estimated minutes to read the body. */
	readingMinutes?: number;
}
