#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { createReader, simbriefDefinition } from './core.js';

async function main() {
  const latest = createReader({
    alias: process.env.SIMBRIEF_ALIAS,
    pilotId: process.env.SIMBRIEF_PILOT_ID,
  });
  const server = new Server({ name: 'simbrief-mcp', version: '0.1.1' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [simbriefDefinition] }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const output =
      params.name === simbriefDefinition.name
        ? await latest(params.arguments ?? {})
        : { error: 'unknown_tool' };
    return { isError: 'error' in output, content: [{ type: 'text', text: JSON.stringify(output) }] };
  });
  await server.connect(new StdioServerTransport());
}

main().catch(() => {
  // Keep stdout for MCP frames and omit configuration values from diagnostics.
  console.error('Cannot start simbrief-mcp. Set exactly one of SIMBRIEF_ALIAS or SIMBRIEF_PILOT_ID.');
  process.exitCode = 1;
});
