import type { APIRoute } from 'astro';
import { mcpDiscovery } from '../../lib/mcp/discovery';

export const GET: APIRoute = async () =>
	new Response(JSON.stringify(mcpDiscovery(), null, 2) + '\n', {
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'Cache-Control': 'public, max-age=3600'
		}
	});
