// Remote MCP server (stateless Streamable HTTP) for Ads Data Preflight.
// Issue: agents could not call the validator; only humans in a browser could.
// Use case: Claude/Cursor/any MCP client connects to https://ads.danubeledger.com/mcp
// and validates a Google Ads conversion CSV before Data Manager import.
// What changed: new /mcp route — initialize, ping, tools/list, tools/call.
// No auth, no sessions, no storage: input is processed in memory only.

import { validateCsv, requirements, MODES } from './_lib/preflight.js';
import { jsonResponse, optionsResponse, rateLimited, readJsonBody } from './_lib/http.js';

const SERVER_INFO = { name: 'ads-data-preflight', title: 'Ads Data Preflight', version: '1.0.0' };
const DEFAULT_PROTOCOL = '2025-06-18';

export const TOOLS = [
  {
    name: 'validate_google_ads_conversions_csv',
    title: 'Validate Google Ads conversions CSV',
    description:
      'Validate a Google Ads conversion CSV (or TSV) before Data Manager import. Two workflows: ' +
      'offline conversion import (gclid/gbraid/wbraid integrity incl. Excel scientific-notation ' +
      'corruption, 90-day lookback) and enhanced conversions for leads (email syntax, strict E.164 ' +
      'phone, or SHA-256 hashed identifiers). Checks column mapping, required fields, timestamps, ' +
      'value/currency and duplicates. Returns a summary plus masked, row-level diagnostics with ' +
      'fixes. Free, no account. Limit 500 rows / 100 KB per call. Input is processed in memory ' +
      'only and never stored or logged; identifier values are masked in the output. If your policy ' +
      'forbids sending customer data to a third party, use the browser-local web tool at ' +
      'https://ads.danubeledger.com instead.',
    inputSchema: {
      type: 'object',
      properties: {
        csv_text: { type: 'string', description: 'CSV or TSV text with a header row, e.g. "gclid,conversion_time,conversion_name,value,currency\\nCj0KCQ...,1735689600,Purchase,49.99,USD".' },
        mode: { type: 'string', enum: MODES, description: 'Workflow: "offline" (click-id import) or "enhanced_leads" (email/phone matching). Omit to infer: email/phone column means enhanced_leads, click-id column alone means offline.' },
        timezone: { type: 'string', description: 'IANA timezone (e.g. "Europe/Budapest") used only for timestamps without an offset. Naive timestamps without a timezone are rejected, never guessed.' },
        column_mappings: {
          type: 'object',
          description: 'Optional explicit header -> field mapping overriding auto-detection. Fields: gclid, gbraid, wbraid, conversion_time, conversion_name, value, currency, order_id, email, phone_number, event_source. Empty string unmaps a header.',
          additionalProperties: { type: 'string' },
        },
      },
      required: ['csv_text'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'get_google_ads_conversion_requirements',
    title: 'Google Ads conversion import requirements',
    description:
      'Return the requirements for a valid Google Ads conversion import: both workflows (offline ' +
      'click-id import, enhanced conversions for leads), the 90-day lookback rule, E.164/hash ' +
      'identifier rules, value/currency rule, deduplication, free limits and privacy notes. ' +
      'No input, no customer data involved.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

function rpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}
function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function toolResult(structured) {
  return {
    content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
    structuredContent: structured,
    isError: structured.ok === false,
  };
}

export function handleRpc(message) {
  const { id, method, params } = message ?? {};
  switch (method) {
    case 'initialize':
      return rpcResult(id, {
        protocolVersion: params?.protocolVersion ?? DEFAULT_PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
        instructions:
          'Validate Google Ads conversion CSVs before Data Manager import. ' +
          'Call validate_google_ads_conversions_csv with CSV text; fix every error diagnostic, then import. ' +
          'Free, stateless, nothing stored.',
      });
    case 'ping':
      return rpcResult(id, {});
    case 'tools/list':
      return rpcResult(id, { tools: TOOLS });
    case 'tools/call': {
      const name = params?.name;
      const args = params?.arguments ?? {};
      if (name === 'validate_google_ads_conversions_csv') return rpcResult(id, toolResult(validateCsv(args)));
      if (name === 'get_google_ads_conversion_requirements') return rpcResult(id, toolResult({ ok: true, ...requirements() }));
      return rpcError(id, -32602, `Unknown tool: ${name}`);
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') return optionsResponse();
  if (request.method === 'GET') {
    // Human/agent-readable discovery document; the protocol itself is POST.
    return jsonResponse({
      name: SERVER_INFO.name,
      title: SERVER_INFO.title,
      version: SERVER_INFO.version,
      description: 'Free remote MCP server: validate Google Ads conversion CSVs before Data Manager import.',
      transport: 'streamable-http',
      endpoint: 'https://ads.danubeledger.com/mcp',
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
      rest_alternative: 'POST https://ads.danubeledger.com/api/validate with the same JSON arguments.',
      docs: 'https://ads.danubeledger.com/agent.html',
      privacy: 'Stateless. Input processed in memory only, never stored or logged.',
    });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST for MCP JSON-RPC, GET for discovery.' } }, 405);
  }
  if (rateLimited(request)) {
    return jsonResponse({ error: { code: 'RATE_LIMITED', message: 'Free endpoint limit: 60 requests/minute. Slow down or use the web tool.' } }, 429);
  }
  const { value, error } = await readJsonBody(request);
  if (error) return jsonResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: error.message } }, 400);
  const messages = Array.isArray(value) ? value : [value];
  const responses = [];
  for (const message of messages) {
    // Notifications (no id) get 202 with an empty body, per Streamable HTTP.
    if (message && message.id === undefined && typeof message.method === 'string') continue;
    responses.push(handleRpc(message));
  }
  if (responses.length === 0) return new Response(null, { status: 202, headers: { 'Cache-Control': 'no-store' } });
  return jsonResponse(Array.isArray(value) ? responses : responses[0]);
}
