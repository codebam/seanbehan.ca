/**
 * The four control-plane pillars, as one list.
 *
 * Two surfaces draw it: the hero's specimen rail on the home page and the
 * material chips on the hiring variant's social card (see og/[slug].png).
 * The card is not allowed its own copy of the list — one list, two surfaces;
 * if a third appears, it reads from here too.
 *
 * The order is the order the grid prints them in, 01 through 04.
 */
export const MATERIALS: ReadonlyArray<{ name: string; use: string }> = [
	{ name: 'Orchestration', use: 'Hierarchical agent fleets' },
	{ name: 'Verification', use: 'Nix, tests & merge gates' },
	{ name: 'Systems', use: 'Blood, Rust & Wayland' },
	{ name: 'Edge', use: 'Cloudflare Workers & MCP' }
];
