/**
 * The four materials the site is built from, as one list.
 *
 * Two surfaces draw it: the hero's material-study grid on the home page and
 * the material chips on the hiring variant's site card (see og/[slug].png).
 * The card is not allowed its own copy of the list — one list, two surfaces;
 * if a third appears, it reads from here too.
 *
 * The order is the order the grid prints them in, 01 through 04.
 */
export const MATERIALS: ReadonlyArray<{ name: string; use: string }> = [
	{ name: 'Rust', use: 'Linux userspace' },
	{ name: 'TypeScript', use: 'Edge applications' },
	{ name: 'NixOS', use: 'Reproducible systems' },
	{ name: 'Workers', use: 'Distributed services' }
];
