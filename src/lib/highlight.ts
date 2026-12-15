/**
 * Syntax highlighting for the code blocks in a post.
 *
 * The SvelteKit site ran shiki inside mdsvex, at build time, over markdown
 * files. The words live in D1 now and pages render on a Worker, so the same
 * highlighter has to run per request — which rules out the default WASM
 * (Oniguruma) engine and the full grammar bundle. Instead: the JavaScript
 * regex engine, and only the languages the posts actually use, each imported
 * on its own so nothing else is in the Worker.
 *
 * The highlighter is created once per isolate and reused. Creating it is the
 * expensive part; highlighting a block afterwards is cheap.
 *
 * Both themes are baked into the same markup: shiki writes `--shiki-light`
 * and `--shiki-dark` custom properties per token and app.css picks one via
 * prefers-color-scheme. That keeps code blocks on the same no-JS theming
 * mechanism as the rest of the site.
 */

import { createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

/** Fence labels the posts use, mapped to the grammar that renders them. */
const LANGS = {
	sh: () => import('@shikijs/langs/shellscript'),
	shell: () => import('@shikijs/langs/shellscript'),
	bash: () => import('@shikijs/langs/shellscript'),
	shellscript: () => import('@shikijs/langs/shellscript'),
	typescript: () => import('@shikijs/langs/typescript'),
	javascript: () => import('@shikijs/langs/javascript'),
	jsx: () => import('@shikijs/langs/jsx'),
	svelte: () => import('@shikijs/langs/svelte'),
	css: () => import('@shikijs/langs/css'),
	html: () => import('@shikijs/langs/html'),
	json: () => import('@shikijs/langs/json'),
	yaml: () => import('@shikijs/langs/yaml'),
	nix: () => import('@shikijs/langs/nix'),
	rust: () => import('@shikijs/langs/rust'),
	toml: () => import('@shikijs/langs/toml'),
	ini: () => import('@shikijs/langs/ini'),
	sql: () => import('@shikijs/langs/sql'),
	nginx: () => import('@shikijs/langs/nginx'),
	systemd: () => import('@shikijs/langs/systemd'),
	dockerfile: () => import('@shikijs/langs/dockerfile'),
	diff: () => import('@shikijs/langs/diff')
} as const;

/** Fence labels that are not shiki language ids. */
const ALIASES: Record<string, keyof typeof LANGS> = {
	conf: 'ini',
	yml: 'yaml',
	docker: 'dockerfile',
	patch: 'diff'
};

let highlighterPromise: Promise<HighlighterCore> | null = null;

function getHighlighter() {
	highlighterPromise ??= createHighlighterCore({
		themes: [import('@shikijs/themes/github-light'), import('@shikijs/themes/github-dark')],
		langs: Object.values(LANGS),
		engine: createJavaScriptRegexEngine()
	}).catch((error) => {
		highlighterPromise = null;
		throw error;
	});
	return highlighterPromise;
}

/** Longest first-line hint quoted in a code block's accessible name. */
const LABEL_HINT_LENGTH = 40;

/**
 * The landmark menu lists every code block as its own entry, so a post with
 * several blocks cannot call all of them "Code block". The fence label plus a
 * short first-line hint keeps each name distinct and tells a screen-reader
 * user which snippet they are jumping to. `plain` fills the label slot for a
 * fence with no language, and whitespace is collapsed so the hint stays one
 * readable line in the accessible name.
 */
function codeBlockLabel(code: string, label: string): string {
	const language = label || 'plain';
	const firstLine = code
		.split(/\r?\n/)
		.map((line) => line.replace(/\s+/g, ' ').trim())
		.find(Boolean);
	if (!firstLine) return `Code block: ${language}`;
	const hint =
		firstLine.length > LABEL_HINT_LENGTH
			? `${firstLine.slice(0, LABEL_HINT_LENGTH - 1).trimEnd()}…`
			: firstLine;
	return `Code block: ${language} — ${hint}`;
}

/**
 * A code block as highlighted HTML — a `<pre>` shiki produced, or the plain
 * one this returns for an unknown label. An unknown or missing label falls
 * back to plain text rather than throwing and failing the whole page.
 */
export async function highlight(code: string, lang?: string): Promise<string> {
	if (typeof code !== 'string') return '';
	const label = typeof lang === 'string' ? lang.toLowerCase() : '';
	// Fence labels are editable content; inherited names such as "constructor"
	// are unknown languages, not entries in either lookup table.
	const resolved = Object.hasOwn(LANGS, label)
		? label
		: Object.hasOwn(ALIASES, label)
			? ALIASES[label]
			: null;

	const highlighter = await getHighlighter();
	return highlighter.codeToHtml(code, {
		lang: resolved ?? 'plaintext',
		themes: { light: 'github-light', dark: 'github-dark' },
		defaultColor: false,
		// github-light's red (#D73A49) is only 3.90:1 on the light code
		// surface (#eeede7), below WCAG AA's 4.5:1. The darkened replacement
		// is 5.73:1; github-dark's own red already passes and is untouched.
		colorReplacements: { 'github-light': { '#d73a49': '#b31d28' } },
		// Shiki makes the <pre> focusable (tabindex="0") because a long line
		// can make it a scroll container. Dropping the tabindex would hurt the
		// keyboard reader who needs to reach that scroll, so the block keeps
		// it and gets the name the default omitted: an unlabelled tab stop
		// tells a screen reader nothing about what it just landed on. `meta`
		// entries become attributes on the <pre> shiki renders.
		meta: {
			role: 'region',
			'aria-label': codeBlockLabel(code, label)
		}
	});
}
