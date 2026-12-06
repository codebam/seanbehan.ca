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
	title: 'Sean Behan — Senior full-stack developer',
	jobTitle: 'Senior full-stack & systems engineer',
	eyebrow: 'Senior full-stack & systems engineer · Linux',
	byline: 'Sean Behan · Ontario, Canada',
	headline: {
		before: 'I build software that lives ',
		emphasis: 'close to the metal',
		after: ' and ships to the edge.'
	},
	intro:
		'Full-stack and systems engineer since 2018. I daily-drive NixOS, write Rust and TypeScript, and ship open-source Linux graphics and Cloudflare Workers systems.',
	writingLinkLabel: 'Read the writing',
	email: 'sean@seanbehan.ca',
	newsletter: {
		...NEWSLETTER,
		eyebrow: 'Email updates',
		heading: 'New posts, in your inbox.',
		blurb: 'Occasional notes on new writing and releases. No spam.',
		shortBlurb: 'Occasional notes from Sean. Unsubscribe any time.'
	},
	// The two lines below are the ones a hiring reader meets before the page:
	// Google's snippet, the social card, the footer and /llms.txt all quote
	// them. Both name the place and the status, because a recruiter filtering
	// for "Toronto" or "open to work" has nothing else on the first screen to
	// read — and the stack keywords live in the description rather than the
	// card, where there is room for them.
	description:
		'Sean Behan — senior full-stack and systems engineer in Ontario, Canada. TypeScript, Rust, Cloudflare Workers, Linux/Wayland/Vulkan, and NixOS; open to full-time roles, remote or GTA hybrid.',
	ogTitle: 'Sean Behan',
	// Kept near the length of the line it replaces: this string is the
	// social card's tagline, set at 26px beside the host on a 1200px card.
	ogDescription: 'Senior full-stack developer · Ontario, Canada · Open to work.',
	leadWith: 'facts',
	showResume: true,
	availability: {
		label: 'Open to work',
		detail: 'Senior Full-Stack or Systems · remote or GTA hybrid',
		// The status box says what is open; this says what is in flight, so
		// a reader sees momentum and not only availability. Matrix Workers
		// is offline now — cost ended the run at 1,000 federated servers —
		// so the line records what it reached and keeps Viewport as the one
		// project still in flight. When one ships or is replaced, this line
		// moves with it.
		currently:
			'In flight: the Viewport compositor maturing. Matrix Workers reached 1,000 federated servers before cost took it offline.'
	},
	// The post closes with the decision a finished article prompts. The
	// résumé is the ask on this origin; the writing is the ask on the
	// handle's, where nobody is being hired through the door.
	postCta: {
		heading: 'Hiring?',
		line: 'Open to senior full-stack or systems roles, remote or GTA hybrid — the résumé has the detail.',
		action: { label: 'View the résumé', href: '/resume' }
	},
	// This origin is the one an employer reads, so its first ask is the résumé
	// and its header leads with it. "Read the writing" moves to the quiet row
	// beside GitHub — still one click away, no longer the primary action.
	primaryAction: { label: 'View the résumé', href: '/resume' },
	nav: [
		{ label: 'Work', href: '/#work' },
		{ label: 'Résumé', href: '/resume' },
		{ label: 'Writing', href: '/posts', via: 'writing' },
		{ label: 'About', href: '/about' },
		{ label: 'Services', href: '/services' }
	],
	// The home page's work history, condensed from resume/resume.md — that
	// file is the source, and this follows it the way projects.ts does: when
	// a date or a number here stops matching the résumé, this is the copy
	// that is wrong. Newest first.
	experience: [
		{
			role: 'Independent Developer',
			org: 'Open Source',
			period: '2021 – Present',
			note: 'Architected @codebam/cf-workers-telegram-bot (330 stars, 214 forks, 120 npm releases, ~1,500 monthly downloads); ships Rust Linux systems (Viewport compositor, viewport-vulkan) and Cloudflare Workers services (Matrix Workers, 45,000-test suite) on NixOS.'
		},
		{
			role: 'Sysadmin and Moderator',
			org: 'mstdn.ca',
			period: 'Jan. 2024 – Present',
			note: 'Operates a production Mastodon instance serving 36,000+ users: upgrades, federation troubleshooting, and moderation across the Fediverse.'
		},
		{
			role: 'Frontend Web Developer',
			org: 'AssetDash',
			period: 'Apr. 2021 – Oct. 2021',
			note: 'Rebuilt the company site on Next.js, TypeScript, and React with a Firebase backend; bounce rate down 15%, user engagement up 20%.'
		},
		{
			role: 'Development Intern',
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
		eyebrow: 'Sean Behan · codebam',
		headline: 'I build systems from the database to the display server.',
		intro:
			'I am a senior full-stack and systems engineer in Ontario, Canada. I have worked across web applications, Linux infrastructure, and open source since my first dated professional role in 2018, focusing on TypeScript, Rust, Cloudflare Workers, Wayland/Vulkan, and NixOS.'
	}
};

/**
 * The handle-first variant. The public projects lead through a front door
 * under the handle people find the code under; the résumé and the commercial
 * pages stay on the legal-name origin and are linked across, not duplicated.
 */
/** @type {SiteConfig} */
const codebam = {
	id: 'codebam',
	url: 'https://codebam.ca',
	name: 'codebam',
	title: 'codebam — Rust, TypeScript, NixOS',
	jobTitle: 'Open-source developer',
	eyebrow: 'Open source · Linux',
	byline: '@codebam · Ontario, Canada',
	headline: {
		before: 'Most of what I build ships ',
		emphasis: 'in the open',
		after: ' — compositors, workers, and the odd bot.'
	},
	intro:
		'Building open-source software since 2018 on NixOS in Rust and TypeScript — Wayland compositors, Cloudflare Workers, and bots.',
	writingLinkLabel: 'Writing',
	email: 'codebam@codebam.ca',
	newsletter: {
		...NEWSLETTER,
		eyebrow: 'Email updates',
		heading: 'Follow the build by email.',
		blurb: 'Occasional notes on new projects, releases, and writing. No spam.',
		shortBlurb: 'Occasional notes from Sean. Unsubscribe any time.'
	},
	description:
		'codebam — open source in Rust, TypeScript and NixOS. A Wayland compositor, Cloudflare Workers, and writing about Linux.',
	ogTitle: 'codebam',
	ogDescription: 'Open source in Rust, TypeScript and NixOS.',
	leadWith: 'work',
	showResume: false,
	// Nobody is being hired through the handle's front door, so there is no
	// status to declare and nothing to point at but the work and the writing.
	availability: null,
	// No hiring ask on this origin — the close points at the code and the
	// writing that explains it, which is what the handle's readers came for.
	postCta: {
		heading: 'Building something similar?',
		line: 'The code ships in the open — read the source, or the writing behind it.',
		action: { label: 'Read the writing', href: '/posts', via: 'writing' }
	},
	primaryAction: { label: 'Work with me', href: '/services', via: 'commerce' },
	nav: [
		{ label: 'Work', href: '/#work' },
		{ label: 'Projects', href: '/projects' },
		{ label: 'Writing', href: '/posts', via: 'writing' },
		{ label: 'About', href: '/about' },
		{ label: 'Services', href: '/services', via: 'commerce' }
	],
	// No résumé on this origin, so there is no history to shorten into a
	// section; it renders nothing rather than an empty heading.
	experience: null,
	about: {
		eyebrow: '@codebam · Ontario, Canada',
		headline: 'The handle behind the repositories.',
		intro:
			'codebam is Sean Behan: a developer building open-source software in Rust and TypeScript. The work ranges from a Wayland compositor to small services designed around Cloudflare Workers, D1 and R2.'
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
		// OPERATOR: an honest starting price or band, e.g. 'Projects start at $2,000 CAD'.
		startingPrice: null,
		// OPERATOR: a typical timeline, e.g. 'Typically 2–4 weeks from an approved scope'.
		timeline: null,
		// OPERATOR: a reply window, e.g. 'Replies within 1–2 business days'.
		replyWindow: null,
		// OPERATOR: project availability for the services page, e.g.
		// 'Taking new projects from October'. Null renders the ask-by-email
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
