/**
 * The site table, as plain JavaScript.
 *
 * It lives outside site.ts so that build tooling can read it with plain
 * `node` — tools/og/build-cards.mjs needs the name and origin of the variant
 * it is drawing cards for, and importing the TypeScript module would mean
 * either a compile step or a second copy of the identity that drifts.
 * site.ts owns the type and the selection; this file owns the values.
 *
 * @typedef {import('./site').SiteConfig} SiteConfig
 */

/**
 * The email list lives on its own origin, outside this repo.
 *
 * Both front doors write to the same group; only the words asking for the
 * subscription differ. The service's public form endpoint accepts this site's
 * origins directly — the form posts cross-origin with no JavaScript, and the
 * service redirects back to `next` with a result banner. The allowlist on the
 * service must name https://seanbehan.ca and https://codebam.ca; adding a
 * front door means adding it there too.
 */
const NEWSLETTER = {
	url: 'https://lists.seanbehan.ca',
	slug: 'seanbehan',
	submitPath: '/api/public/subscribe'
};

/** @type {SiteConfig} */
const seanbehan = {
	id: 'seanbehan',
	url: 'https://seanbehan.ca',
	name: 'Sean Behan',
	title: 'Sean Behan — Agentic Systems Architect & Principal Engineer',
	jobTitle: 'Agentic Systems Architect & Principal Engineer',
	eyebrow: 'Agentic Systems Architect · Principal Engineer',
	byline: 'Sean Behan · Ontario, Canada · Depth 0',
	headline: {
		before: "I don't write code anymore. I ",
		emphasis: 'orchestrate agents',
		after: ' that orchestrate agents.'
	},
	intro:
		'Systems engineer since 2018. I design the specifications, model-routing topologies, declarative NixOS agent fleets, and deterministic verification gates that ship Wayland compositors, federated edge runtimes, and production infrastructure.',
	writingLinkLabel: 'Read the writing',
	email: 'sean@seanbehan.ca',
	newsletter: {
		...NEWSLETTER,
		eyebrow: 'Field dispatches',
		heading: 'Architecture notes, in your inbox.',
		blurb:
			'Dispatches on multi-agent orchestration, verification gates, NixOS, and shipped systems.',
		shortBlurb: 'Occasional engineering dispatches from Sean. Unsubscribe any time.'
	},
	// The two lines below are the ones a hiring manager or advisory client meets
	// before the page: Google's snippet, the social card, the footer and
	// /llms.txt all quote them. Kept strictly within the 160-char snippet budget.
	description:
		'Agentic systems architect & principal engineer in Ontario. Multi-agent orchestration, NixOS fleets, Rust/Blood Wayland, Cloudflare Workers. Hiring & advisory.',
	ogTitle: 'Sean Behan',
	// Kept concise for the 1200x630 social card footer bar.
	ogDescription: 'Agentic Systems Architect · Ontario, Canada · Roles & Advisory.',
	leadWith: 'facts',
	showResume: true,
	availability: {
		label: 'Open to roles & advisory',
		detail:
			'Staff/Principal Agentic Systems roles (remote or GTA) & scoped architecture engagements',
		currently:
			'In flight: Artery & Vein (Wayland compositor in Blood) and multi-wave NixOS agent fleet tooling.'
	},
	postCta: {
		heading: 'Hiring or building with agents?',
		line: 'Open to Staff/Principal systems roles and scoped agentic engineering advisory — start with the résumé or services.',
		action: { label: 'View the résumé', href: '/resume' }
	},
	// This origin leads with the résumé for hiring readers, with Advisory &
	// services paired right beside it in the home hero.
	primaryAction: { label: 'View the résumé', href: '/resume' },
	nav: [
		{ label: 'Work', href: '/#work' },
		{ label: 'Résumé', href: '/resume' },
		{ label: 'Services', href: '/services' },
		{ label: 'Writing', href: '/posts', via: 'writing' },
		{ label: 'About', href: '/about' }
	],
	// The home page's work history, condensed from resume/resume.md — that
	// file is the source, and this follows it the way projects.ts does: role
	// and org must match resume/resume.md 1:1 (enforced by site.test.ts).
	experience: [
		{
			role: 'Agentic Systems Architect & Independent Engineer',
			org: 'Open Source',
			period: '2021 – Present',
			note: 'Runs a declarative multi-host NixOS agent fleet (tiered model routing, parallel git-worktree waves, XERJ + Obsidian dual memory) to ship Artery & Vein (Blood Wayland compositor), Viewport & viewport-vulkan (Rust/Vulkan), Matrix Workers (45,000-test suite, 1,000 federated servers), and @codebam/cf-workers-telegram-bot (214 forks, 120 npm releases, ~1,500 monthly downloads).'
		},
		{
			role: 'Systems Administrator and Moderator',
			org: 'mstdn.ca',
			period: 'Jan. 2024 – Present',
			note: 'Operates a production Mastodon instance serving 36,000+ users: upgrades, ActivityPub federation troubleshooting, and moderation across the Fediverse.'
		},
		{
			role: 'Frontend Web Developer',
			org: 'AssetDash',
			period: 'Apr. 2021 – Oct. 2021',
			note: 'Rebuilt the company site on Next.js, TypeScript, and React with a Firebase backend; bounce rate down 15%, user engagement up 20%.'
		},
		{
			role: 'Software Development Intern',
			org: 'AVROD',
			period: 'Sep. 2019 – Apr. 2020',
			note: 'Built a web store with Django and MySQL.'
		},
		{
			role: 'Assistant Automation Coordinator',
			org: 'Elections Canada',
			period: 'Oct. 2019',
			note: 'Kept polling-station computer systems online through the 2019 federal election alongside a team of 10+.'
		},
		{
			role: 'IT Student Advisor',
			org: 'Trent University IT',
			period: 'May 2018 – Apr. 2020',
			note: 'Diagnosed and repaired student and faculty machines at the library front desk across Windows and macOS.'
		}
	],
	about: {
		eyebrow: 'Sean Behan · @codebam',
		headline: 'I architect systems from the agent harness to the display server.',
		intro:
			'I am an agentic systems architect and engineer in Ontario, Canada (professional experience since 2018). Instead of hand-writing boilerplate line by line, I build hierarchical agent fleets, model-routing policies, declarative NixOS substrates, and automated verification gates that ship real systems in Blood, Rust, and TypeScript.'
	}
};

/**
 * The handle-first variant. The public repositories and shipped architecture
 * receipts lead under @codebam; the résumé and advisory pages stay on the
 * legal-name origin and are linked across, not duplicated.
 */
/** @type {SiteConfig} */
const codebam = {
	id: 'codebam',
	url: 'https://codebam.ca',
	name: 'codebam',
	title: 'codebam — Agent Fleets, Wayland & Edge Systems',
	jobTitle: 'Agentic Systems Architect & Open-Source Engineer',
	eyebrow: 'Open-Source Lab · Multi-Agent Systems',
	byline: '@codebam · Ontario, Canada · Fleet Lab',
	headline: {
		before: 'Shipped in the open by ',
		emphasis: 'orchestrated agents',
		after: ' — compositors, edge runtimes, and the fleet behind them.'
	},
	intro:
		'Public systems built since 2018 on NixOS via multi-agent orchestration — Wayland compositors in Blood and Rust, federated Cloudflare Workers runtimes, and the control plane that ships them.',
	writingLinkLabel: 'Writing',
	email: 'codebam@codebam.ca',
	newsletter: {
		...NEWSLETTER,
		eyebrow: 'Field dispatches',
		heading: 'Follow the fleet by email.',
		blurb: 'Notes on new releases, multi-agent pipelines, compositors, and technical writing.',
		shortBlurb: 'Occasional engineering dispatches from Sean. Unsubscribe any time.'
	},
	description:
		'codebam — multi-agent orchestration, NixOS fleets, Blood/Rust Wayland compositors, and Cloudflare Workers built in the open.',
	ogTitle: 'codebam',
	ogDescription: 'Agent fleets, Wayland compositors & Cloudflare Workers.',
	leadWith: 'work',
	showResume: false,
	availability: null,
	postCta: {
		heading: 'Building agentic systems?',
		line: 'Read the open-source receipts or explore architecture advisory on seanbehan.ca.',
		action: { label: 'Read the writing', href: '/posts', via: 'writing' }
	},
	primaryAction: { label: 'Advisory & services', href: '/services', via: 'commerce' },
	nav: [
		{ label: 'Work', href: '/#work' },
		{ label: 'Projects', href: '/projects' },
		{ label: 'Writing', href: '/posts', via: 'writing' },
		{ label: 'About', href: '/about' },
		{ label: 'Services', href: '/services', via: 'commerce' }
	],
	experience: null,
	about: {
		eyebrow: '@codebam · Ontario, Canada',
		headline: 'The handle behind the agent fleet and repositories.',
		intro:
			'codebam is Sean Behan: an engineer shipping open-source systems by orchestrating hierarchical AI agents on NixOS — from Blood and Rust Wayland compositors to Cloudflare Workers services backed by deterministic test suites.'
	}
};

/**
 * Every variant, keyed by the value PUBLIC_SITE takes.
 * @type {Record<string, SiteConfig>}
 */
export const SITES = { seanbehan, codebam };

/**
 * Commercial facts only the operator can approve.
 *
 * A null field is deliberate: the services and contact pages render a
 * number-free fallback for it today, and the supplied string verbatim once it
 * is set here. Nothing in a template has to change when that happens, and no
 * price, timeline or reply window is invented to fill the gap.
 *
 * @typedef {{
 *   startingPrice: string | null,
 *   timeline: string | null,
 *   replyWindow: string | null,
 *   availability: string | null
 * }} CommerceFacts
 */
/** @type {{ seanbehan: CommerceFacts }} */
export const COMMERCE = {
	seanbehan: {
		// OPERATOR: an honest starting price or band, e.g. 'Engagements start at $3,500 CAD'.
		startingPrice: null,
		// OPERATOR: a typical timeline, e.g. 'Typically 1–4 weeks from an approved scope'.
		timeline: null,
		// OPERATOR: a reply window, e.g. 'Replies within 1–2 business days'.
		replyWindow: null,
		// OPERATOR: project availability for the services page, e.g.
		// 'Taking new advisory engagements next month'. Null renders the ask-by-email
		// fallback rather than borrowing the hiring status.
		availability: null
	}
};

/**
 * Falling back rather than throwing is deliberate: an unset or mistyped
 * PUBLIC_SITE should produce the original site, not a failed deploy.
 */
export const siteFor = (/** @type {string | undefined} */ id) => {
	const key = id ?? '';
	// PUBLIC_SITE is operator input; inherited object keys are not variants.
	return Object.hasOwn(SITES, key) ? SITES[key] : seanbehan;
};
