/**
 * Normalise a tag into a URL slug: trim, fold to lowercase, spell the two
 * punctuation marks that carry meaning (# and +), and turn every other run of
 * non-alphanumerics into a single hyphen ("Secure Boot" -> "secure-boot",
 * "C++" -> "c-plus-plus"). A leaf module with no content-layer imports, so a
 * template can use it without pulling `emdash` in with it.
 */
export const slugifyTag = (tag: string): string => {
	const slug = tag
		.trim()
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/#/g, ' sharp ')
		.replace(/\+/g, ' plus ')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return slug || 'tag';
};

/**
 * Display form of a tag. D1 stores a lowercased slug beside the term's label,
 * and the label is the normal name; this map rescues proper nouns like "nixos"
 * for terms whose label was never filled in, and leaves everything else as it
 * arrived. The own-property check keeps tags such as "constructor" from reading
 * a value inherited from Object.prototype.
 */
const TAG_LABELS: Record<string, string> = {
	nixos: 'NixOS',
	typescript: 'TypeScript',
	javascript: 'JavaScript',
	sveltekit: 'SvelteKit',
	svelte: 'Svelte',
	'steam-deck': 'Steam Deck',
	'secure-boot': 'Secure Boot',
	wireshark: 'Wireshark',
	cloudflare: 'Cloudflare',
	usb: 'USB',
	css: 'CSS',
	raid: 'RAID',
	linux: 'Linux',
	rust: 'Rust',
	systemd: 'systemd',
	podman: 'Podman',
	docker: 'Docker',
	ostree: 'OSTree',
	react: 'React',
	websocket: 'WebSocket',
	alpine: 'Alpine',
	quadlet: 'Quadlet'
};

export const displayTag = (tag: string): string => {
	const slug = slugifyTag(tag);
	return Object.hasOwn(TAG_LABELS, slug) ? TAG_LABELS[slug]! : tag;
};
