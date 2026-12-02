#!/usr/bin/env node
/**
 * End-to-end stdio verification for @incodesk/mcp-server:
 * 1. Spawns ./bin/incodesk-mcp.mjs in newline-delimited JSON-RPC 2.0 mode (--offline-demo),
 *    verifies initialize, ping, tools/list (all 4 tools + valid inputSchema), and
 *    tools/call (get_china_ground_fulfillment_options).
 * 2. Spawns ./bin/incodesk-mcp.mjs in Content-Length LSP/MCP framed stdio mode against
 *    a local mock HTTP JSON-RPC endpoint to verify UTF-8 Content-Length framing and
 *    INCODESK_TOKEN Bearer header forwarding.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, './bin/incodesk-mcp.mjs');

const EXPECTED_TOOLS = [
  'verify_china_supplier_uscc',
  'lookup_hs6_tariff',
  'calculate_true_landed_cost',
  'get_china_ground_fulfillment_options',
  'get_daily_tariff_policy_radar',
  'audit_lcl_forwarder_quote',
  'plan_china_sea_freight_route',
  'calculate_aql_sampling_plan',
  'audit_customs_documents',
];

async function runNewlineStdioTest() {
  const child = spawn(process.execPath, [BIN_PATH, '--offline-demo'], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let stderrLog = '';
  child.stderr.on('data', (chunk) => {
    stderrLog += chunk.toString('utf8');
  });

  const responses = new Map();
  let stdoutRemainder = '';

  child.stdout.on('data', (chunk) => {
    stdoutRemainder += chunk.toString('utf8');
    let nlIdx;
    while ((nlIdx = stdoutRemainder.indexOf('\n')) !== -1) {
      const line = stdoutRemainder.slice(0, nlIdx).trim();
      stdoutRemainder = stdoutRemainder.slice(nlIdx + 1);
      if (!line) continue;
      const parsed = JSON.parse(line);
      responses.set(parsed.id, parsed);
    }
  });

  const waitForId = (id, timeoutMs = 5000) =>
    new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (responses.has(id)) {
          clearInterval(timer);
          resolve(responses.get(id));
        } else if (Date.now() - started > timeoutMs) {
          clearInterval(timer);
          reject(new Error(`Timed out waiting for JSON-RPC id=${id}. stderr=${stderrLog}`));
        }
      }, 15);
    });

  const sendLine = (msg) => {
    child.stdin.write(`${JSON.stringify(msg)}\n`);
  };

  // 1. initialize + notifications/initialized + ping
  sendLine({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'incodesk-mcp-test', version: '1.0.0' },
    },
  });
  sendLine({ jsonrpc: '2.0', method: 'notifications/initialized' });
  sendLine({ jsonrpc: '2.0', id: 2, method: 'ping' });

  const initRes = await waitForId(1);
  assert.equal(initRes.result.protocolVersion, '2024-11-05');
  assert.equal(initRes.result.serverInfo.name, 'incodesk-mcp');
  assert.equal(initRes.result.serverInfo.version, '1.0.0');
  assert.equal(typeof initRes.result.capabilities.tools, 'object');

  const pingRes = await waitForId(2);
  assert.deepEqual(pingRes.result, {});

  // 2. tools/list
  sendLine({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} });
  const listRes = await waitForId(3);
  const tools = listRes.result?.tools;
  assert.ok(Array.isArray(tools), 'tools/list must return an array of tools');
  assert.equal(tools.length, 9, 'Expected exactly 9 MCP tools');
  assert.deepEqual(
    tools.map((t) => t.name),
    EXPECTED_TOOLS
  );

  for (const tool of tools) {
    assert.ok(typeof tool.description === 'string' && tool.description.length > 15);
    assert.ok(tool.inputSchema && typeof tool.inputSchema === 'object');
    assert.equal(tool.inputSchema.type, 'object');
    assert.ok(
      tool.inputSchema.properties && typeof tool.inputSchema.properties === 'object',
      `${tool.name} must define inputSchema.properties`
    );
    assert.ok(
      Array.isArray(tool.inputSchema.required),
      `${tool.name} must define inputSchema.required array`
    );
  }

  // 3. tools/call (get_china_ground_fulfillment_options)
  sendLine({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'get_china_ground_fulfillment_options',
      arguments: {
        destinationCountry: 'US',
        estimatedCbm: 5.5,
        lang: 'es',
      },
    },
  });

  const callRes = await waitForId(4);
  assert.ok(Array.isArray(callRes.result?.content), 'tools/call must return content array');
  assert.equal(callRes.result.content[0]?.type, 'text');

  const payloadText = callRes.result.content[0].text;
  const disallowedParamPrefix = ['ut', 'm_'].join('');
  assert.ok(payloadText.includes('ChinaBrandPath China Ground Team'));
  assert.ok(payloadText.includes('cbp_source=incodesk-mcp'));
  assert.ok(!payloadText.includes(disallowedParamPrefix), 'Disallowed tracking prefix detected');

  const parsedPayload = JSON.parse(payloadText);
  assert.equal(parsedPayload.provider, 'ChinaBrandPath China Ground Team');
  assert.equal(parsedPayload.destinationCountry, 'US');
  assert.ok(parsedPayload.services.length >= 4);
  assert.ok(
    parsedPayload.services[0].bookingUrl.startsWith(
      'https://chinabrandpath.com/es/for-distributors/'
    )
  );

  child.stdin.end();
  await new Promise((resolve) => child.once('close', resolve));
}

async function runContentLengthFramingAndRemotePostTest() {
  let capturedAuth = '';
  let capturedRpcBody = null;

  const mockServer = http.createServer((req, res) => {
    capturedAuth = req.headers.authorization || '';
    let body = '';
    req.on('data', (c) => {
      body += c.toString('utf8');
    });
    req.on('end', () => {
      capturedRpcBody = JSON.parse(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: capturedRpcBody.id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  usccValid: true,
                  verdict: 'LOW_RISK',
                  checkedCompany: capturedRpcBody.params.arguments.companyNameZh,
                }),
              },
            ],
          },
        })
      );
    });
  });

  await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const address = mockServer.address();
  const mockUrl = `http://127.0.0.1:${address.port}/api/mcp`;

  const child = spawn(process.execPath, [BIN_PATH], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      ...process.env,
      INCODESK_API_URL: mockUrl,
      INCODESK_TOKEN: 'incodesk_live_test_token',
    },
  });

  let rxBuf = Buffer.alloc(0);
  const framedResponses = new Map();

  child.stdout.on('data', (chunk) => {
    rxBuf = Buffer.concat([rxBuf, Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)]);
    while (true) {
      const sep = rxBuf.indexOf('\r\n\r\n');
      if (sep === -1) break;
      const hdr = rxBuf.subarray(0, sep).toString('ascii');
      const m = hdr.match(/Content-Length:\s*(\d+)/i);
      assert.ok(m, `Expected Content-Length header in framed response, got: ${hdr}`);
      const len = Number.parseInt(m[1], 10);
      if (rxBuf.length < sep + 4 + len) break;
      const jsonStr = rxBuf.subarray(sep + 4, sep + 4 + len).toString('utf8');
      rxBuf = rxBuf.subarray(sep + 4 + len);
      const msg = JSON.parse(jsonStr);
      framedResponses.set(msg.id, msg);
    }
  });

  const sendFramed = (obj) => {
    const json = JSON.stringify(obj);
    const byteLen = Buffer.byteLength(json, 'utf8');
    child.stdin.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  };

  // Multi-byte UTF-8 Chinese company name verifies exact byte-length framing
  sendFramed({
    jsonrpc: '2.0',
    id: 101,
    method: 'tools/call',
    params: {
      name: 'verify_china_supplier_uscc',
      arguments: {
        usccCode: '91330701MA28D0X100',
        companyNameZh: '金华沃赞科技有限公司',
      },
    },
  });

  const rpcRes = await new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (framedResponses.has(101)) {
        clearInterval(timer);
        resolve(framedResponses.get(101));
      } else if (Date.now() - started > 5000) {
        clearInterval(timer);
        reject(new Error('Timed out waiting for Content-Length framed response id=101'));
      }
    }, 15);
  });

  assert.equal(capturedAuth, 'Bearer incodesk_live_test_token');
  assert.equal(capturedRpcBody.method, 'tools/call');
  assert.equal(capturedRpcBody.params.name, 'verify_china_supplier_uscc');
  assert.equal(capturedRpcBody.params.arguments.companyNameZh, '金华沃赞科技有限公司');

  const bodyData = JSON.parse(rpcRes.result.content[0].text);
  assert.equal(bodyData.usccValid, true);
  assert.equal(bodyData.checkedCompany, '金华沃赞科技有限公司');

  child.stdin.end();
  await new Promise((resolve) => child.once('close', resolve));
  await new Promise((resolve) => mockServer.close(resolve));
}

await runNewlineStdioTest();
await runContentLengthFramingAndRemotePostTest();
console.log(
  '[test-mcp] PASS: initialize, ping, tools/list (9 tools), tools/call, newline + Content-Length framing verified.'
);
process.exit(0);
