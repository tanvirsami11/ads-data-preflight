// REST twin of the MCP validate tool: POST /api/validate
// Issue: not every agent speaks MCP; plain HTTP agents need the same check.
// Use case: POST {"csv_text": "...", "mode": "offline"} -> summary +
// masked diagnostics before Google Ads Data Manager import.
// What changed: new route sharing the MCP core; stateless, nothing stored.

import { validateCsv, requirements } from '../_lib/preflight.js';
import { jsonResponse, optionsResponse, rateLimited, readJsonBody } from '../_lib/http.js';

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') return optionsResponse();
  if (request.method === 'GET') {
    return jsonResponse({
      endpoint: 'POST https://ads.danubeledger.com/api/validate',
      mcp_endpoint: 'https://ads.danubeledger.com/mcp',
      docs: 'https://ads.danubeledger.com/agent.html',
      example_request: {
        csv_text: 'gclid,conversion_time,conversion_name,value,currency\nCj0KCQ-example-click-id,1735689600,Purchase,49.99,USD',
        mode: 'offline',
      },
      requirements: requirements(),
    });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST with a JSON body containing csv_text.' } }, 405);
  }
  if (rateLimited(request)) {
    return jsonResponse({ error: { code: 'RATE_LIMITED', message: 'Free endpoint limit: 60 requests/minute.' } }, 429);
  }
  const { value, error } = await readJsonBody(request);
  if (error) return jsonResponse({ ok: false, error }, 400);
  const result = validateCsv(value ?? {});
  return jsonResponse(result, result.ok ? 200 : 400);
}
