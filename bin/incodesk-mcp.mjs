#!/usr/bin/env node
/**
 * @incodesk/mcp-server v1.0.0
 * Zero-dependency Node.js (>=20) Model Context Protocol (MCP) stdio connector
 * for Claude Desktop, Claude Code, OpenAI Codex, and OpenClaw.
 *
 * Supports BOTH newline-delimited JSON-RPC 2.0 messages AND Content-Length
 * framed LSP/MCP stdio messages over process.stdin / process.stdout.
 */

const SERVER_NAME = 'incodesk-mcp';
const SERVER_VERSION = '1.0.0';
const PROTOCOL_VERSION = '2024-11-05';

const DEFAULT_API_URL = 'https://tools.chinabrandpath.com/api/mcp';
const API_URL = (process.env.INCODESK_API_URL || DEFAULT_API_URL).trim();
const API_TOKEN = (process.env.INCODESK_TOKEN || '').trim();
const OFFLINE_DEMO =
  process.argv.includes('--offline-demo') ||
  process.env.INCODESK_OFFLINE_DEMO === '1' ||
  process.env.INCODESK_OFFLINE_DEMO === 'true';

const NON_EN_LOCALES = new Set([
  'es',
  'fr',
  'pt',
  'de',
  'ja',
  'ar',
  'id',
  'hi',
  'ru',
  'zh-cn',
]);

export const MCP_TOOLS = [
  {
    name: 'verify_china_supplier_uscc',
    description:
      'Verify China 18-digit USCC check-digit, statutory prefecture/city, Pinyin beneficiary match, SWIFT BIC syntax/country, and multi-buyer fraud radar.',
    inputSchema: {
      type: 'object',
      properties: {
        usccCode: {
          type: 'string',
          description:
            "18-digit China Unified Social Credit Code (USCC), e.g. '91440300MA5FX2R885'.",
        },
        companyNameZh: {
          type: 'string',
          description:
            'Registered Chinese company name on the business license (used for Pinyin wire beneficiary matching).',
        },
        claimedCity: {
          type: 'string',
          description:
            "City or province claimed by the supplier on its quote or Proforma Invoice, e.g. 'Shenzhen'.",
        },
        beneficiaryNameEn: {
          type: 'string',
          description:
            'English bank wire beneficiary name printed on the Proforma Invoice (PI).',
        },
        swiftBic: {
          type: 'string',
          description: '8- or 11-character bank SWIFT/BIC code on wire instructions.',
        },
        bankAccountOrIban: {
          type: 'string',
          description: 'Beneficiary bank account number or IBAN.',
        },
        bankCountryCode: {
          type: 'string',
          description:
            "ISO 3166-1 alpha-2 country code where the bank account is domiciled (e.g. 'CN', 'HK', 'SG').",
        },
        bankChangedRecently: {
          type: 'boolean',
          description:
            'Set true if the supplier requested a last-minute bank account change prior to deposit or balance wire.',
        },
      },
      required: ['usccCode'],
    },
  },
  {
    name: 'lookup_hs6_tariff',
    description:
      'Search 5,613 WCO 6-digit HS headings by product description or prefix and inspect destination duty/VAT rules.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description:
            "Product description, material/function keywords, or 2- to 6-digit HS code prefix (e.g. 'lithium power bank', '850760', 'vacuum flask').",
        },
        destinationCountry: {
          type: 'string',
          description:
            "Optional ISO 3166-1 alpha-2 destination market code (e.g. 'US', 'DE', 'GB', 'MX', 'SA', 'AU', 'BR') for national tariff and import VAT/GST guidance.",
        },
        limit: {
          type: 'integer',
          description: 'Maximum number of 6-digit WCO HS matches to return (1-25, default 10).',
          minimum: 1,
          maximum: 25,
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'calculate_true_landed_cost',
    description:
      'Compute unit & shipment true landed cost (EXW/FOB/CIF/DDP, freight, insurance, customs duty, uplift, VAT/GST, net margin).',
    inputSchema: {
      type: 'object',
      properties: {
        countryCode: {
          type: 'string',
          description:
            "Destination ISO 3166-1 alpha-2 country code (e.g. 'US', 'DE', 'GB', 'CA', 'AU', 'MX', 'SA').",
        },
        incoterm: {
          type: 'string',
          enum: ['EXW', 'FOB', 'CIF', 'DDP'],
          description: "Quoted Incoterm 2020 rule ('EXW', 'FOB', 'CIF', or 'DDP').",
        },
        qty: {
          type: 'number',
          description: 'Order quantity in units.',
        },
        unitPriceUsd: {
          type: 'number',
          description: 'Quoted supplier unit price in USD.',
        },
        freightUsd: {
          type: 'number',
          description: 'International ocean, air, or express freight cost in USD.',
        },
        insuranceUsd: {
          type: 'number',
          description: 'Cargo insurance cost in USD (default 0).',
        },
        exwOriginPickupUsd: {
          type: 'number',
          description: 'Origin pickup and export clearance cost in USD when incoterm is EXW.',
        },
        portAndBrokerageUsd: {
          type: 'number',
          description: 'Destination customs brokerage (CHA) and port/CFS handling fees in USD.',
        },
        dutyPct: {
          type: 'number',
          description: 'Applicable customs import duty rate in percent (e.g. 7.5 for 7.5%).',
        },
        customsUpliftPct: {
          type: 'number',
          description: 'Customs valuation uplift percentage if applicable (default 0).',
        },
        vatGstPct: {
          type: 'number',
          description: 'Destination import VAT/GST rate in percent (e.g. 19 for DE, 20 for GB, 0 for US).',
        },
        vatRecoverable: {
          type: 'boolean',
          description:
            'True if the importer is VAT/GST-registered and reclaims import VAT as input tax credit.',
        },
        bankFxFeePct: {
          type: 'number',
          description: 'Wire transfer and FX spread percentage (default 0.5).',
        },
        targetSellingPriceUsd: {
          type: 'number',
          description: 'Optional target unit selling price in USD to compute projected net margin.',
        },
        channelFeePct: {
          type: 'number',
          description: 'Optional marketplace or payment fee percentage on selling price (default 0).',
        },
      },
      required: ['countryCode', 'incoterm', 'qty', 'unitPriceUsd'],
    },
  },
  {
    name: 'get_china_ground_fulfillment_options',
    description:
      'Get ChinaBrandPath China Ground Team booking links & scope for free statutory verification, multi-brand sample consolidation, ISO 2859-1 AQL 2.5 pre-shipment QC, and DDP/CIF/FOB shipping.',
    inputSchema: {
      type: 'object',
      properties: {
        destinationCountry: {
          type: 'string',
          description:
            "Optional ISO 3166-1 alpha-2 destination country code (e.g. 'US', 'DE', 'SA', 'MX', 'BR').",
        },
        estimatedCbm: {
          type: 'number',
          description: 'Optional estimated shipment volume in cubic meters (CBM).',
        },
        serviceFocus: {
          type: 'string',
          enum: [
            'all',
            'supplier_verification',
            'sample_consolidation',
            'aql_qc_inspection',
            'ddp_cif_fob_shipping',
            'verified_chinese_brands',
          ],
          description: "Optional fulfillment scope filter (default 'all').",
        },
        lang: {
          type: 'string',
          description:
            "Optional locale code ('en', 'es', 'fr', 'pt', 'de', 'ja', 'ar', 'id', 'hi', 'ru', 'zh-cn').",
        },
      },
      required: [],
    },
  },
  {
    name: 'get_daily_tariff_policy_radar',
    description:
      'Retrieve daily synced ECB FX benchmark, active 2026-2027 US/EU/UK/MX tariff policy overlays (Section 321, 301, 232, TIGIE, ICS2), and latest US Federal Register customs notices.',
    inputSchema: {
      type: 'object',
      properties: {
        countryCode: {
          type: 'string',
          description: "Optional destination country ISO2 code (e.g. 'US', 'DE', 'GB', 'MX').",
        },
        hsCode: {
          type: 'string',
          description: "Optional 2- to 6-digit HS code prefix (e.g. '850760', '7318').",
        },
      },
      required: [],
    },
  },
  {
    name: 'audit_lcl_forwarder_quote',
    description:
      'Audit a freight forwarder LCL/CIF/DDU/DDP quote for hidden destination CFS/DTHC/Delivery Order traps, lowball ocean freight bait, and missing validity dates.',
    inputSchema: {
      type: 'object',
      properties: {
        quoteText: {
          type: 'string',
          description: 'Raw freight forwarder quote text (email, WhatsApp, or PDF copy).',
        },
        expectedIncoterm: {
          type: 'string',
          enum: ['FOB', 'EXW', 'CIF', 'DDP'],
          description: "Target Incoterm 2020 rule you asked the forwarder to quote (default 'FOB').",
        },
      },
      required: ['quoteText'],
    },
  },
  {
    name: 'plan_china_sea_freight_route',
    description:
      'Calculate nautical distance, sailing & door-to-door transit days, Suez/Panama/Cape chokepoints, and 2026–2027 Chinese New Year factory shutdown collision.',
    inputSchema: {
      type: 'object',
      properties: {
        originPortCode: {
          type: 'string',
          description: "China origin port UN/LOCODE (e.g. 'CNSHA', 'CNNGB', 'CNSZX', 'CNTAO').",
        },
        destPortCode: {
          type: 'string',
          description: "Destination port UN/LOCODE (e.g. 'USLAX', 'DEHAM', 'NLRTM', 'GBFXT', 'MXZLO').",
        },
        factoryReadyDate: {
          type: 'string',
          description: "Factory cargo ready date in YYYY-MM-DD format (e.g. '2027-01-22').",
        },
        rerouteViaCape: {
          type: 'boolean',
          description: 'Set true to simulate Cape of Good Hope detour around Red Sea / Suez.',
        },
      },
      required: ['originPortCode', 'destPortCode'],
    },
  },
  {
    name: 'calculate_aql_sampling_plan',
    description:
      'Compute ISO 2859-1 / ANSI Z1.4 pre-shipment QC sampling code letter, sample size, cartons to open, and Major/Minor Accept-Reject (Ac/Re) limits.',
    inputSchema: {
      type: 'object',
      properties: {
        lotSize: {
          type: 'integer',
          description: 'Total order quantity in units (e.g. 3500).',
        },
        unitsPerCarton: {
          type: 'integer',
          description: 'Units packed per master carton (default 12).',
        },
        level: {
          type: 'string',
          enum: ['S-1', 'S-2', 'S-3', 'S-4', 'I', 'II', 'III'],
          description: "ISO 2859-1 inspection level (default 'II').",
        },
        majorAql: {
          type: 'number',
          description: 'Major defects AQL threshold (default 2.5).',
        },
        minorAql: {
          type: 'number',
          description: 'Minor defects AQL threshold (default 4.0).',
        },
      },
      required: ['lotSize'],
    },
  },
  {
    name: 'audit_customs_documents',
    description:
      'Cross-audit Commercial Invoice (PI/CI), Packing List, Draft Bill of Lading, and Freight Invoice text for quantity, weight, HS6, and beneficiary mismatches before releasing balance payment.',
    inputSchema: {
      type: 'object',
      properties: {
        documentsText: {
          type: 'string',
          description:
            'Combined text of 2–4 shipment documents labeled with [PI], [Packing List], [Draft B/L], and/or [Freight Invoice].',
        },
      },
      required: ['documentsText'],
    },
  },
];

const KNOWN_TOOL_NAMES = new Set(MCP_TOOLS.map((t) => t.name));

function buildMainSiteUrl(pathname, lang, extraParams = {}, hash = '') {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const normLang = String(lang || 'en').trim().toLowerCase();
  const localePrefix = NON_EN_LOCALES.has(normLang) ? `/${normLang}` : '';
  const url = new URL(`https://chinabrandpath.com${localePrefix}${cleanPath}`);
  url.searchParams.set('cbp_source', 'incodesk-mcp');
  for (const [k, v] of Object.entries(extraParams)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      url.searchParams.set(k, String(v).trim());
    }
  }
  const suffix = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '';
  return `${url.toString()}${suffix}`;
}

function buildOfflineGroundFulfillmentResult(rawArgs = {}) {
  const country = String(rawArgs.destinationCountry || '')
    .trim()
    .toUpperCase()
    .slice(0, 2);
  const cbmNum = Number(rawArgs.estimatedCbm);
  const cbmParam = Number.isFinite(cbmNum) && cbmNum > 0 ? cbmNum.toFixed(2) : undefined;
  const lang = String(rawArgs.lang || 'en').trim().toLowerCase();
  const serviceFocus = String(rawArgs.serviceFocus || 'all').trim();

  const sharedParams = {
    ...(country ? { country } : {}),
    ...(cbmParam ? { cbm: cbmParam } : {}),
  };

  const payload = {
    provider: 'ChinaBrandPath China Ground Team',
    legalOperator: 'Jinhua Wozan Technology Co., Ltd. (Yiwu · Ningbo · Shenzhen)',
    attributionSource: 'cbp_source=incodesk-mcp',
    requestedFocus: serviceFocus,
    destinationCountry: country || 'GLOBAL',
    estimatedCbm: cbmParam ? Number(cbmParam) : null,
    services: [
      {
        id: 'supplier_verification',
        title: 'Free Statutory Supplier & Brand Verification',
        scope:
          '18-digit China USCC business license check, statutory prefecture/city match, Pinyin beneficiary verification, and factory legitimacy screening before wiring deposit.',
        pricing: 'Free baseline verification',
        bookingUrl: buildMainSiteUrl('/for-distributors/', lang, sharedParams, 'application'),
      },
      {
        id: 'sample_consolidation',
        title: 'Multi-Brand Sample Consolidation',
        scope:
          'Collect samples from multiple Chinese factories into our Jinhua/Yiwu & Shenzhen hubs, verify SKU specs, and ship in one consolidated carton to cut courier spend.',
        bookingUrl: buildMainSiteUrl('/for-distributors/', lang, sharedParams, 'application'),
      },
      {
        id: 'aql_qc_inspection',
        title: 'ISO 2859-1 (AQL 2.5 / 4.0) Pre-Shipment QC Inspection',
        scope:
          'On-site carton count, workmanship & functional testing, barcode/origin label check, and photo/video audit report prior to 70% balance wire.',
        bookingUrl: buildMainSiteUrl('/for-distributors/', lang, sharedParams, 'application'),
      },
      {
        id: 'ddp_cif_fob_shipping',
        title: 'DDP / CIF / FOB Export Consolidation & Fulfillment',
        scope:
          'Transparent LCL/FCL ocean, air cargo, and compliant customs clearance quotes from Ningbo, Shanghai, Yiwu, and Shenzhen.',
        bookingUrl: buildMainSiteUrl('/for-distributors/', lang, sharedParams, 'application'),
      },
      {
        id: 'verified_chinese_brands',
        title: 'Vetted Chinese Brands Recruiting Regional Distributors',
        scope:
          'Direct trial orders and regional distribution onboarding with 100+ screened Chinese manufacturers and consumer brands.',
        bookingUrl: buildMainSiteUrl('/brands/', lang, sharedParams),
      },
    ],
    workspaceUrl: 'https://incodesk.com/?cbp_source=incodesk-mcp',
    calculatorsUrl: 'https://tools.chinabrandpath.com/?cbp_source=incodesk-mcp',
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

async function handleToolsCall(id, params) {
  const toolName = typeof params?.name === 'string' ? params.name.trim() : '';
  const toolArgs =
    params?.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
      ? params.arguments
      : {};

  if (!toolName || !KNOWN_TOOL_NAMES.has(toolName)) {
    return {
      error: {
        code: -32602,
        message: `Unknown IncoDesk MCP tool '${toolName}'. Available tools: ${MCP_TOOLS.map((t) => t.name).join(', ')}`,
      },
    };
  }

  if (OFFLINE_DEMO) {
    if (toolName === 'get_china_ground_fulfillment_options') {
      return { result: buildOfflineGroundFulfillmentResult(toolArgs) };
    }
    return {
      result: {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Offline demo mode is active (--offline-demo). Connect to ${API_URL} without --offline-demo to execute live '${toolName}' calculations.`,
          },
        ],
      },
    };
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': `${SERVER_NAME}/${SERVER_VERSION}`,
  };
  if (API_TOKEN) {
    headers.Authorization = `Bearer ${API_TOKEN}`;
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: id ?? 1,
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: toolArgs,
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    const contentType = response.headers.get('content-type') || '';
    if (response.ok && contentType.includes('application/json')) {
      const rpcPayload = await response.json();
      if (rpcPayload && typeof rpcPayload === 'object') {
        if ('result' in rpcPayload) {
          return { result: rpcPayload.result };
        }
        if ('error' in rpcPayload) {
          return { error: rpcPayload.error };
        }
      }
    }

    // Deterministic local fallback for ChinaBrandPath China Ground Team links if API endpoint is unreachable/offline
    if (toolName === 'get_china_ground_fulfillment_options') {
      return { result: buildOfflineGroundFulfillmentResult(toolArgs) };
    }

    return {
      result: {
        isError: true,
        content: [
          {
            type: 'text',
            text: `IncoDesk MCP endpoint (${API_URL}) returned HTTP ${response.status}. Verify INCODESK_API_URL and optional INCODESK_TOKEN environment variables, or open https://incodesk.com/?cbp_source=incodesk-mcp.`,
          },
        ],
      },
    };
  } catch (err) {
    if (toolName === 'get_china_ground_fulfillment_options') {
      return { result: buildOfflineGroundFulfillmentResult(toolArgs) };
    }

    const reason = err instanceof Error ? err.message : String(err);
    return {
      result: {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Unable to reach IncoDesk MCP endpoint (${API_URL}): ${reason}. Check your network connection, INCODESK_API_URL, or INCODESK_TOKEN.`,
          },
        ],
      },
    };
  }
}

function writeRpcMessage(obj, framingMode) {
  const json = JSON.stringify(obj);
  if (framingMode === 'content-length') {
    const byteLen = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

async function dispatchJsonRpcRaw(rawText, framingMode) {
  let msg;
  try {
    msg = JSON.parse(rawText);
  } catch {
    writeRpcMessage(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON payload.' },
      },
      framingMode
    );
    return;
  }

  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    writeRpcMessage(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid Request: expected JSON-RPC 2.0 object.' },
      },
      framingMode
    );
    return;
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;
  const id = msg.id;
  const method = typeof msg.method === 'string' ? msg.method : '';

  // JSON-RPC notifications (no `id`) do not emit a response
  if (!hasId || method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return;
  }

  if (method === 'initialize') {
    writeRpcMessage(
      {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          serverInfo: {
            name: SERVER_NAME,
            version: SERVER_VERSION,
          },
          capabilities: {
            tools: {},
          },
        },
      },
      framingMode
    );
    return;
  }

  if (method === 'ping') {
    writeRpcMessage({ jsonrpc: '2.0', id, result: {} }, framingMode);
    return;
  }

  if (method === 'tools/list') {
    writeRpcMessage(
      {
        jsonrpc: '2.0',
        id,
        result: {
          tools: MCP_TOOLS,
        },
      },
      framingMode
    );
    return;
  }

  if (method === 'tools/call') {
    const outcome = await handleToolsCall(id, msg.params || {});
    if (outcome.error) {
      writeRpcMessage({ jsonrpc: '2.0', id, error: outcome.error }, framingMode);
    } else {
      writeRpcMessage({ jsonrpc: '2.0', id, result: outcome.result }, framingMode);
    }
    return;
  }

  writeRpcMessage(
    {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32601,
        message: `Method not found: ${method}`,
      },
    },
    framingMode
  );
}

/**
 * Dual-mode stdio stream reader supporting both:
 * 1) Newline-delimited JSON-RPC 2.0 (`{"jsonrpc":"2.0",...}\n`)
 * 2) LSP/MCP `Content-Length: <bytes>\r\n\r\n<utf8-body>` framing
 */
let rxBuffer = Buffer.alloc(0);
let processingChain = Promise.resolve();

function findHeaderTerminator(buf) {
  const crlfIdx = buf.indexOf('\r\n\r\n');
  if (crlfIdx !== -1) {
    return { headerEnd: crlfIdx, bodyStart: crlfIdx + 4 };
  }
  const lfIdx = buf.indexOf('\n\n');
  if (lfIdx !== -1) {
    return { headerEnd: lfIdx, bodyStart: lfIdx + 2 };
  }
  return null;
}

function drainRxBuffer(isEof = false) {
  while (rxBuffer.length > 0) {
    // Strip leading whitespace / stray CR-LF between frames
    let start = 0;
    while (
      start < rxBuffer.length &&
      (rxBuffer[start] === 0x20 ||
        rxBuffer[start] === 0x09 ||
        rxBuffer[start] === 0x0d ||
        rxBuffer[start] === 0x0a)
    ) {
      start++;
    }
    if (start > 0) {
      rxBuffer = rxBuffer.subarray(start);
    }
    if (rxBuffer.length === 0) {
      break;
    }

    const firstByte = rxBuffer[0];
    const looksLikeJson = firstByte === 0x7b /* { */ || firstByte === 0x5b; /* [ */

    if (!looksLikeJson) {
      const term = findHeaderTerminator(rxBuffer);
      if (!term) {
        if (isEof) {
          const leftover = rxBuffer.toString('utf8').trim();
          rxBuffer = Buffer.alloc(0);
          if (leftover) {
            processingChain = processingChain.then(() => dispatchJsonRpcRaw(leftover, 'newline'));
          }
        }
        break;
      }

      const headerText = rxBuffer.subarray(0, term.headerEnd).toString('ascii');
      const match = headerText.match(/content-length\s*:\s*(\d+)/i);
      if (!match) {
        // Malformed header line; drop up to bodyStart and continue
        rxBuffer = rxBuffer.subarray(term.bodyStart);
        continue;
      }

      const byteLength = Number.parseInt(match[1], 10);
      const frameEnd = term.bodyStart + byteLength;
      if (rxBuffer.length < frameEnd) {
        break; // Wait for full UTF-8 body bytes
      }

      const bodyText = rxBuffer.subarray(term.bodyStart, frameEnd).toString('utf8');
      rxBuffer = rxBuffer.subarray(frameEnd);
      processingChain = processingChain.then(() =>
        dispatchJsonRpcRaw(bodyText, 'content-length')
      );
      continue;
    }

    // Newline-delimited JSON-RPC mode
    const nlIdx = rxBuffer.indexOf(0x0a);
    if (nlIdx === -1) {
      if (isEof) {
        const tail = rxBuffer.toString('utf8').trim();
        rxBuffer = Buffer.alloc(0);
        if (tail) {
          processingChain = processingChain.then(() => dispatchJsonRpcRaw(tail, 'newline'));
        }
      }
      break;
    }

    const line = rxBuffer.subarray(0, nlIdx).toString('utf8').trim();
    rxBuffer = rxBuffer.subarray(nlIdx + 1);
    if (line.length > 0) {
      processingChain = processingChain.then(() => dispatchJsonRpcRaw(line, 'newline'));
    }
  }
}

process.stdin.on('data', (chunk) => {
  const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
  rxBuffer = rxBuffer.length === 0 ? buf : Buffer.concat([rxBuffer, buf]);
  drainRxBuffer(false);
});

process.stdin.on('end', () => {
  drainRxBuffer(true);
});
