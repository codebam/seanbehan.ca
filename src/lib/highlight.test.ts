import { describe, expect, it } from 'vitest';
import { highlight } from './highlight';

// The <code> span is the grammar's work. The <pre> around it also carries the
// fence label as aria-label, which is not the grammar that ended up resolving.
const tokens = (html: string) =>
	html.slice(html.indexOf('<code>') + '<code>'.length, html.lastIndexOf('</code>'));

const luminance = (hex: string) => {
	const channels = hex
		.replace('#', '')
		.match(/.{2}/g)!
		.map((part) => parseInt(part, 16) / 255)
		.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
	return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
};

const contrast = (a: string, b: string) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi! + 0.05) / (lo! + 0.05);
};

describe('highlight', () => {
	it.each([
		['sh', 'echo hi'],
		['shell', 'echo hi'],
		['bash', 'echo hi'],
		['shellscript', 'echo hi'],
		['typescript', 'const x = 1;'],
		['javascript', 'const x = 1;'],
		['jsx', 'const x = <div/>;'],
		['svelte', '<div>hi</div>'],
		['css', 'a { color: red; }'],
		['html', '<div>hi</div>'],
		['json', '{"a":1}'],
		['yaml', 'key: value'],
		['nix', '{ a = 1; }'],
		['rust', 'fn main() {}'],
		['toml', 'key = "value"'],
		['ini', '[section]\nkey = value'],
		['sql', 'SELECT 1;'],
		['nginx', 'server { listen 80; }'],
		['systemd', '[Unit]\nDescription=hi'],
		['dockerfile', 'FROM alpine'],
		['diff', '-old\n+new']
	])('marks up %s code with shiki token styles', async (label, code) => {
		const html = await highlight(code, label);

		expect(html).toContain('<pre class="shiki');
		expect(html).toContain('<code>');
		expect(tokens(html)).toContain('--shiki-light:');
		expect(tokens(html)).toContain('--shiki-dark:');
		expect(html).toContain(`aria-label="Code block: ${label} — `);
	});

	it('keeps each code block name distinct with the fence label and a first-line hint', async () => {
		const first = await highlight('export GPG_TTY="$(tty)"', 'sh');
		const second = await highlight('export SSH_AUTH_SOCK=…', 'sh');
		const third = await highlight('const ready = true;');

		expect(first).toContain('aria-label="Code block: sh — export GPG_TTY=&#x22;$(tty)&#x22;"');
		expect(second).toContain('aria-label="Code block: sh — export SSH_AUTH_SOCK=…"');
		expect(third).toContain('aria-label="Code block: plain — const ready = true;"');
		expect(
			new Set([first, second, third].map((html) => html.match(/aria-label="([^"]+)"/)?.[1])).size
		).toBe(3);
	});

	it('truncates a long first-line hint so the accessible name stays short', async () => {
		const longLine = 'const aVeryLongVariableName = aFunctionCall(anotherValue, 12345);';
		const html = await highlight(longLine, 'typescript');
		const label = html.match(/aria-label="([^"]+)"/)?.[1] ?? '';

		expect(label).toBe('Code block: typescript — const aVeryLongVariableName = aFunction…');
		expect(label).not.toContain('anotherValue');
	});

	it('replaces the light-mode red token with one that clears AA contrast', async () => {
		const html = await highlight('export FOO=1', 'sh');

		expect(html).toContain('--shiki-light:#b31d28');
		expect(html).not.toContain('--shiki-light:#D73A49');
		// The dark theme's red is a different value and already passes on its surface.
		expect(html).toContain('--shiki-dark:#F97583');
	});

	it('keeps every emitted token colour at AA contrast on the code surface', async () => {
		const samples: Array<[string, string]> = [
			['html', '<a href="/x" class="y">hi</a>'],
			['typescript', 'export const x = (value: number): string => (value > 0 ? "yes" : "no");'],
			['sh', 'export FOO=1 # comment'],
			['json', '{"key": true}']
		];
		for (const [lang, code] of samples) {
			const html = await highlight(code, lang);
			for (const match of html.matchAll(/--shiki-(light|dark):(#[0-9a-fA-F]{6})/g)) {
				const surface = match[1] === 'light' ? '#e8e5dd' : '#1d212b';
				expect(contrast(match[2]!, surface)).toBeGreaterThanOrEqual(4.5);
			}
		}
	});

	it('lowercases a fence label before resolving it', async () => {
		const html = await highlight('const x = 1;', 'TYPESCRIPT');

		expect(tokens(html)).toBe(tokens(await highlight('const x = 1;', 'typescript')));
		expect(html).toContain('aria-label="Code block: typescript — const x = 1;"');
	});

	// The four fence labels that are not shiki language ids. Each resolves to
	// its canonical grammar, but the aria-label keeps the word the author wrote.
	it.each([
		['conf', 'ini', '[section]\nkey = value'],
		['yml', 'yaml', 'key: value'],
		['docker', 'dockerfile', 'FROM alpine'],
		['patch', 'diff', '-old\n+new']
	])('%s renders the same tokens as %s', async (alias, canonical, code) => {
		const html = await highlight(code, alias);

		expect(tokens(html)).toBe(tokens(await highlight(code, canonical)));
		expect(tokens(html)).toContain('--shiki-light:');
	});

	it('names the fence label, not the resolved grammar, in the alias aria-label', async () => {
		const html = await highlight('key: value', 'yml');

		expect(html).toContain('aria-label="Code block: yml — key: value"');
		expect(html).not.toContain('aria-label="Code block: yaml');
	});

	it.each(['not-a-language', 'constructor', '__proto__'])(
		'falls back to plaintext for unknown label %j without throwing',
		async (label) => {
			const html = await highlight('const x = 1;', label);

			expect(html).toContain('<pre');
			expect(html).toContain(`aria-label="Code block: ${label} — const x = 1;"`);
			expect(tokens(html)).not.toContain('--shiki-light:');
			expect(tokens(html)).toContain('<span>const x = 1;</span>');
		}
	);

	it('labels a block with no language as plain and adds its first-line hint', async () => {
		const html = await highlight('const x = 1;');

		expect(tokens(html)).not.toContain('--shiki-light:');
		expect(html).toContain('aria-label="Code block: plain — const x = 1;"');
	});

	it('handles non-string code and language inputs without throwing', async () => {
		expect(await highlight(null as unknown as string, 'ts')).toBe('');
		const html = await highlight('const x = 1;', 123 as unknown as string);
		expect(html).toContain('aria-label="Code block: plain — const x = 1;"');
	});
});
