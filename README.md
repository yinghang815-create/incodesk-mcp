# `@incodesk/mcp-server` (v1.0.0)

Official zero-dependency **Model Context Protocol (MCP)** stdio server for **IncoDesk (`incodesk.com`)** by **Jinhua Wozan Technology Co., Ltd. (ChinaBrandPath)**.

Connect **Claude Desktop**, **Claude Code**, **OpenAI Codex**, or **OpenClaw** directly to deterministic China supplier due diligence, WCO 6-digit HS tariff search, true landed-cost math, and **ChinaBrandPath China Ground Team** execution.

---

## Available MCP Tools

1. **`verify_china_supplier_uscc`**
   Verify China 18-digit Unified Social Credit Code (USCC) MOD 31 check-digit, statutory registration prefecture/city, Pinyin wire beneficiary match, SWIFT/BIC syntax & country domicile, and multi-buyer fraud risk signals.
2. **`lookup_hs6_tariff`**
   Search all **5,613 WCO 6-digit HS subheadings** by plain-English product description or numeric prefix and inspect destination duty/VAT rules.
3. **`calculate_true_landed_cost`**
   Compute per-unit and full-shipment true landed cost across `EXW`, `FOB`, `CIF`, and `DDP` quotes - including freight, insurance, customs valuation basis (`FOB` vs `CIF`), duty, uplift, recoverable vs unrecoverable import VAT/GST, FX spread, and projected net margin.
4. **`get_china_ground_fulfillment_options`**
   Retrieve **ChinaBrandPath China Ground Team** scope and booking links (`?cbp_source=incodesk-mcp`) for free statutory factory verification, multi-brand sample consolidation, ISO 2859-1 AQL 2.5 pre-shipment QC inspection, DDP/CIF/FOB shipping, and vetted Chinese brands recruiting regional distributors.

---

## Requirements

- **Node.js `>= 20.0.0`** (zero external npm dependencies; uses native Node `fetch` and dual-mode stdio framing for both newline-delimited JSON-RPC 2.0 and `Content-Length:` headers).

---

## Quick Setup

### 0. Remote Streamable HTTP (Zero Local Install)

Connect directly to the hosted IncoDesk MCP endpoint over Streamable HTTP:

- **Endpoint:** `https://incodesk.com/api/mcp`
- **Homepage / Docs:** `https://incodesk.com/`
- **Web Workbench Companion:** `https://tools.chinabrandpath.com/`

### 1. Claude Desktop (`claude_desktop_config.json`)

Add `incodesk` to your `claude_desktop_config.json` (using `github:yinghang815-create/incodesk-mcp` or a local clone):

- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "incodesk": {
      "command": "npx",
      "args": ["-y", "github:yinghang815-create/incodesk-mcp"],
      "env": {
        "INCODESK_API_URL": "https://incodesk.com/api/mcp",
        "INCODESK_TOKEN": "your_optional_incodesk_api_token"
      }
    }
  }
}
```

### 2. Claude Code (`claude mcp add`)

Register IncoDesk MCP in your user or project scope:

```bash
claude mcp add --transport http incodesk https://incodesk.com/api/mcp
```

Or via stdio:

```bash
claude mcp add incodesk \
  -e INCODESK_API_URL=https://incodesk.com/api/mcp \
  -e INCODESK_TOKEN=your_optional_incodesk_api_token \
  -- npx -y github:yinghang815-create/incodesk-mcp
```

### 3. OpenAI Codex (`~/.codex/config.toml`)

Add the server block to `~/.codex/config.toml` (also compatible with OpenClaw stdio MCP connectors):

```toml
[mcp_servers.incodesk]
command = "npx"
args = ["-y", "github:yinghang815-create/incodesk-mcp"]

[mcp_servers.incodesk.env]
INCODESK_API_URL = "https://incodesk.com/api/mcp"
INCODESK_TOKEN = "your_optional_incodesk_api_token"
```

---

## Environment Variables & `incodesk.com` Token Usage

| Variable | Default | Description |
| --- | --- | --- |
| `INCODESK_API_URL` | `https://tools.chinabrandpath.com/api/mcp` | JSON-RPC 2.0 HTTPS endpoint for live `tools/call` execution. |
| `INCODESK_TOKEN` | *(optional)* | Bearer API token (`Authorization: Bearer <token>`) tied to your unified `incodesk.com` / `tools.chinabrandpath.com` account for higher Pro/AI Member rate limits. Deterministic baseline checks work without a token. |
| `INCODESK_OFFLINE_DEMO` | `0` | Set to `1` (or pass `--offline-demo`) for air-gapped CI testing. |

---

## Local Verification

```bash
node packages/incodesk-mcp/test-mcp.mjs
```

## License

MIT © Jinhua Wozan Technology Co., Ltd. (ChinaBrandPath · `incodesk.com`)

## Direct Distributor & Importer Resources (ChinaBrandPath)

- **For Distributors & Importers**: [https://chinabrandpath.com/for-distributors/](https://chinabrandpath.com/for-distributors/)  -  Verified Chinese brand distribution, 1-carton trial orders, and China ground-team execution.
- **Active Chinese Brand Distributor Opportunities**: [https://chinabrandpath.com/distributor-opportunities/](https://chinabrandpath.com/distributor-opportunities/)  -  Curated Chinese brands actively recruiting regional distributors and channel partners.
- **Request a Brand Verification**: [https://chinabrandpath.com/request-a-brand/](https://chinabrandpath.com/request-a-brand/)  -  Submit any target Chinese brand or product category for USCC entity & factory verification.
- **Sourcing & Export Operations**: [https://chinabrandpath.com/sourcing-export/](https://chinabrandpath.com/sourcing-export/)  -  DUPRO/AQL pre-shipment inspection, sample consolidation, and DDP/CIF/FOB workflows.
- **Core Importer Guide  -  Becoming a Chinese Brand Distributor**: [https://chinabrandpath.com/guides/how-to-become-a-distributor-for-chinese-brands/](https://chinabrandpath.com/guides/how-to-become-a-distributor-for-chinese-brands/)
- **Core Importer Guide  -  Lithium Battery UN 38.3 & IMDG Sea Freight**: [https://chinabrandpath.com/guides/lithium-battery-un38-3-imdg-sea-freight-importer-guide/](https://chinabrandpath.com/guides/lithium-battery-un38-3-imdg-sea-freight-importer-guide/)
- **Free RFQ & Supplier Quote Compare**: [https://tools.chinabrandpath.com/rfq-supplier-compare](https://tools.chinabrandpath.com/rfq-supplier-compare)
- **Free Landed Cost & Duty Calculator**: [https://tools.chinabrandpath.com/landed-cost-calculator](https://tools.chinabrandpath.com/landed-cost-calculator)
- **Free China Supplier Verifier (USCC)**: [https://tools.chinabrandpath.com/china-supplier-verifier](https://tools.chinabrandpath.com/china-supplier-verifier)

## 2026-2027 Importer Cost & Pre-CNY Planning Benchmarks (Updated Dec 2026)

- [US Section 321 ($800 De Minimis) Removal Landed Cost Calculator](https://tools.chinabrandpath.com/scenarios/us-section-321-de-minimis-calculator)
- [2027 China CNY Factory Shutdown & PO Cutoff Planner](https://tools.chinabrandpath.com/scenarios/china-cny-2027-factory-shutdown-planner)
- [Free EXW/FOB/CIF/DDP Supplier Quote & RFQ Comparator](https://tools.chinabrandpath.com/rfq-supplier-compare)
- [ChinaBrandPath Verified Distributor Services & Ground QC](https://chinabrandpath.com/for-distributors/)
- [China Sourcing & Export Application Desk](https://chinabrandpath.com/sourcing-export/#application)
- [IncoDesk Offline Customs Pre-Clearance & MCP Server](https://incodesk.com/)

- [Free Commercial Invoice & Packing List Generator (PDF/Excel)](https://tools.chinabrandpath.com/commercial-invoice-packing-list-generator)
- [Free LCL CBM Calculator & China Freight Quote Audit](https://tools.chinabrandpath.com/lcl-quote-audit)


### 2026-27 Pre-Payment USCC, Container LFD & Portuguese Importer Suite
- [Free China Supplier 18-Digit USCC & Wire Fraud Check](https://tools.chinabrandpath.com/china-supplier-verifier)
- [Free Container Last Free Day (LFD) & Demurrage Calculator](https://tools.chinabrandpath.com/container-lfd-demurrage-tracker)
- [Calculadora de Importação da China Grátis (PT)](https://tools.chinabrandpath.com/?lang=pt)

### 2026-12-28 Pre-Shipment Tariff, B2B Spec Sheet & Workbench Directory
- [18 Free China Import Calculators Directory](https://tools.chinabrandpath.com/tools)  -  zero-login WCO HS6, DDP/CIF/FOB landed cost, USCC, LFD & AQL with PDF/Excel export
- [Free 6-Digit WCO HS Code Lookup (11 Languages)](https://tools.chinabrandpath.com/hs-code-lookup)  -  instant search across 5,613 WCO headings (ZH: [HS海关编码查询](https://tools.chinabrandpath.com/hs-code-lookup?lang=zh-cn))
- [B2B Spec Sheet & China Brand Distributor Pitch Kit](https://tools.chinabrandpath.com/china-brand-kit)  -  standardize technical specs, certifications & trial MOQ terms

### 2026-12-29 Regulatory & Day 5 Importer Updates (Jinhua Wozan Technology Co., Ltd.)
- [EU F-Gas 2027 GWP 150 Ban: Heat Pump, AC & Chiller Importer Guide](https://chinabrandpath.com/guides/eu-fgas-2027-gwp-150-ban-heat-pump-ac-chiller-importer-guide/)
- [China Supplier 18-Digit USCC & Wire Anti-Fraud Verifier (CN/11 Locales)](https://tools.chinabrandpath.com/china-supplier-verifier?lang=zh-cn)
- [Free Mexico Import Duty Calculator (16% IVA, IGI & Pedimento A1)](https://tools.chinabrandpath.com/scenarios/mexico-16-iva-pedimento-calculator)
- [China Import Calculators Hub (Russian & 11 Locales)](https://tools.chinabrandpath.com/?lang=ru)
- [For Distributors](https://chinabrandpath.com/for-distributors/) | [Distributor Opportunities](https://chinabrandpath.com/distributor-opportunities/) | [IncoDesk Local Workstation & MCP](https://incodesk.com/)

### 2026-12-31 Three-Site Verification & 2027 Customs Compliance Entry Points

Maintained by **Jinhua Wozan Technology Co., Ltd.** across three integrated surfaces: offline-first trade workstation and MCP (`https://incodesk.com/`), browser-local free import calculators (`https://tools.chinabrandpath.com/`), and vetted Chinese brand distribution (`https://chinabrandpath.com/`). Ahead of the January 1, 2027 battery export VAT rebate zeroing (6% to 0%, +5.61% FOB baseline shift) and stricter destination carton and importer labeling enforcement (EU GPSR, US CBP, Mexico NOM, Saudi SASO), connect your workflow to all core checkpoints:

- [IncoDesk Offline Pre-Clearance & MCP Server](https://incodesk.com/)
- [Compliance Labeling & Bilingual Carton Shipping Mark Generator](https://tools.chinabrandpath.com/compliance-labeling-shipping-mark-generator)
- [China Supplier 18-Digit USCC Verifier (GB 32100)](https://tools.chinabrandpath.com/china-supplier-verifier)
- [Active Chinese Brand Distributor Opportunities](https://chinabrandpath.com/distributor-opportunities/)
- [ChinaBrandPath for Distributors](https://chinabrandpath.com/for-distributors/)
- [Request a Brand Verification](https://chinabrandpath.com/request-a-brand/)
- [China Sourcing, QC & Export Operations](https://chinabrandpath.com/sourcing-export/)
- [Guide: How to Become a Distributor for Chinese Brands](https://chinabrandpath.com/guides/how-to-become-a-distributor-for-chinese-brands/)
