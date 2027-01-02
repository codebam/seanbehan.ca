import { describe, expect, it, vi } from 'vitest';

// tools.ts reaches retrieval.ts, which imports cloudflare:workers through resume.ts.
// The discovery document only needs the tool registry, so stub the retrieval layer
// the same way tools.test.ts does.
vi.mock('./retrieval', () => ({
	getEntry: async () => null,
	getFacts: () => ({}),
	getResume: async () => ({ url: '', text: null, updated: null }),
	listPosts: async () => [],
	searchContent: async () => []
}));

import { site } from '../site';
import { mcpDiscovery } from './discovery';
import { LATEST_PROTOCOL_VERSION, initializeResult } from './protocol';
import { TOOL_DEFINITIONS } from './tools';

const doc = mcpDiscovery();

describe('mcpDiscovery', () => {
	it('carries the minimum discovery fields for this origin', () => {
		expect(doc.name).toBe(site.name);
		expect(doc.description).toBe(site.description);
		expect(doc.url).toBe(site.url);
		expect(doc.contact).toBe(site.email);
		expect(new URL(doc.url).origin).toBe(site.url);
	});

	it('describes the live /mcp endpoint and protocol version', () => {
		const server = initializeResult({});
		expect(doc.protocolVersion).toBe(LATEST_PROTOCOL_VERSION);
		expect(doc.serverInfo).toEqual(server.serverInfo);
		expect(doc.transport).toEqual({ type: 'streamable-http', endpoint: '/mcp' });
		expect(doc.endpoints[0]?.url).toBe(`${site.url}/mcp`);
		expect(doc.endpoints[0]?.methods).toContain('POST');
	});

	it('advertises every live tool and gates only ask behind bearer auth', () => {
		expect(doc.tools.map((tool) => tool.name)).toEqual(TOOL_DEFINITIONS.map((tool) => tool.name));
		expect(doc.authentication.required).toBe(false);
		expect(doc.authentication.schemes).toEqual(['bearer']);
		expect(
			doc.tools.filter((tool) => tool.authentication === 'bearer').map((tool) => tool.name)
		).toEqual(['ask']);
	});

	it('serializes to JSON with the full tool catalogue intact', () => {
		const parsed = JSON.parse(JSON.stringify(doc));
		expect(parsed).toEqual(doc);
		expect(parsed.tools).toHaveLength(TOOL_DEFINITIONS.length);
	});
});
