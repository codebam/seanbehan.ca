import { beforeEach, describe, expect, it, vi } from 'vitest';

const bucket = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('cloudflare:workers', () => ({ env: { RESUME: bucket } }));

import { GET as getMarkdown } from '../pages/resume.md';
import { GET as getPdf } from '../pages/resume.pdf';
import { GET as getText } from '../pages/resume.txt';

const object = () => ({
	body: new ReadableStream({
		start(controller) {
			controller.enqueue(new TextEncoder().encode('resume body'));
			controller.close();
		}
	}),
	size: 11,
	httpEtag: '"etag-1"',
	uploaded: new Date('2026-12-30T12:00:00Z')
});

const request = (path: string, headers: Record<string, string> = {}) =>
	new Request(`https://seanbehan.ca${path}`, { headers });

beforeEach(() => {
	bucket.get.mockReset();
});

describe('resume artifact routes', () => {
	it('streams the PDF with its filename and ETag', async () => {
		bucket.get.mockResolvedValue(object());
		const response = await getPdf({ request: request('/resume.pdf') } as never);

		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('application/pdf');
		expect(response.headers.get('Content-Disposition')).toBe(
			'inline; filename="Sean-Behan-Resume.pdf"'
		);
		expect(response.headers.get('ETag')).toBe('"etag-1"');
		expect(await response.text()).toBe('resume body');
	});

	it('answers a matching If-None-Match with 304 for every artifact', async () => {
		for (const [route, path] of [
			[getPdf, '/resume.pdf'],
			[getText, '/resume.txt'],
			[getMarkdown, '/resume.md']
		] as const) {
			bucket.get.mockResolvedValue(object());
			const response = await route({
				request: request(path, { 'If-None-Match': '"etag-1"' })
			} as never);
			expect(response.status).toBe(304);
			expect(await response.text()).toBe('');
		}
	});

	it('answers 404 when the bucket is empty', async () => {
		bucket.get.mockResolvedValue(null);
		for (const [route, path] of [
			[getPdf, '/resume.pdf'],
			[getText, '/resume.txt'],
			[getMarkdown, '/resume.md']
		] as const) {
			const response = await route({ request: request(path) } as never);
			expect(response.status).toBe(404);
			expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
		}
	});

	it('gives the markdown source a download filename too', async () => {
		bucket.get.mockResolvedValue(object());
		const response = await getMarkdown({ request: request('/resume.md') } as never);

		expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
		expect(response.headers.get('Content-Disposition')).toBe(
			'inline; filename="Sean-Behan-Resume.md"'
		);
	});
});
