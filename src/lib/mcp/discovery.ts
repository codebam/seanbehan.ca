/**
 * The MCP discovery document served at /.well-known/mcp.json.
 *
 * Agents can find /mcp from /llms.txt, but the well-known card is the
 * machine-readable handshake they look for before opening a JSON-RPC
 * connection. The card mirrors the live server: the protocol version, server
 * identity, capabilities and tool catalogue are imported from the protocol
 * and tool modules rather than copied here, so a renamed tool or a new
 * protocol version cannot leave the discovery document lying.
 *
 * Top-level name/description/url/contact are the minimum discovery contract;
 * the SEP-1649 server-card fields describe the actual deployment. Both origins
 * serve their own variant's identity.
 */
import { absolute, site } from '../site';
import { initializeResult, LATEST_PROTOCOL_VERSION } from './protocol';
import { TOOL_DEFINITIONS } from './tools';

/** Tools that require Authorization: Bearer <MCP_ASK_TOKEN>. */
const AUTHENTICATED_TOOLS = new Set(['ask']);

export function mcpDiscovery() {
	const server = initializeResult({});
	return {
		name: site.name,
		description: site.description,
		url: site.url,
		contact: site.email,
		$schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
		version: '1.0',
		protocolVersion: LATEST_PROTOCOL_VERSION,
		serverInfo: server.serverInfo,
		transport: {
			type: 'streamable-http',
			endpoint: '/mcp'
		},
		endpoints: [
			{
				name: 'mcp',
				description:
					'Stateless Streamable HTTP MCP endpoint: POST JSON-RPC 2.0, no session required.',
				url: absolute('/mcp'),
				type: 'streamable-http',
				protocolVersion: LATEST_PROTOCOL_VERSION,
				methods: ['POST', 'DELETE', 'OPTIONS'],
				authentication: {
					required: false,
					schemes: ['bearer'],
					note: 'Anonymous for the retrieval tools; ask requires Authorization: Bearer <token> when enabled.'
				}
			}
		],
		capabilities: server.capabilities,
		instructions: server.instructions,
		authentication: {
			required: false,
			schemes: ['bearer'],
			note: 'Retrieval tools (search_content, get_entry, list_posts, get_resume, get_facts) are anonymous. ask requires a deployment bearer token (MCP_ASK_TOKEN).'
		},
		tools: TOOL_DEFINITIONS.map((tool) => ({
			name: tool.name,
			title: tool.title,
			description: tool.description,
			inputSchema: tool.inputSchema,
			annotations: tool.annotations,
			authentication: AUTHENTICATED_TOOLS.has(tool.name) ? 'bearer' : 'none'
		}))
	};
}
