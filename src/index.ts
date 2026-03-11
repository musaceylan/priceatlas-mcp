import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API_BASE = process.env.PRICEATLAS_API_URL ?? 'http://localhost:4000';

// ─── Helpers ────────────────────────────────────────────────────────────────

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

function text(data: unknown): { content: Array<{ type: 'text'; text: string }> } {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(msg: string) {
  return {
    content: [{ type: 'text' as const, text: msg }],
    isError: true,
  };
}

// ─── Server ─────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: 'priceatlas',
  version: '0.1.0',
});

// ─── Tools ──────────────────────────────────────────────────────────────────

server.tool(
  'lookup_product',
  'Look up a product by barcode (EAN/UPC). Returns product name, brand, quantity, and image from Open Food Facts.',
  { barcode: z.string().describe('Product barcode (8-14 digits)') },
  async ({ barcode }) => {
    try {
      const product = await api(`/api/product/${barcode}`);
      return text(product);
    } catch (e) {
      return errorResult(`Product lookup failed: ${(e as Error).message}`);
    }
  },
);

server.tool(
  'search_products',
  'Search for products by name. Returns matching products from Open Food Facts.',
  {
    query: z.string().describe('Search query (min 2 characters)'),
    limit: z.number().min(1).max(20).default(10).describe('Max results (1-20, default 10)'),
  },
  async ({ query, limit }) => {
    try {
      const results = await api(`/api/search?q=${encodeURIComponent(query)}&limit=${limit}`);
      return text(results);
    } catch (e) {
      return errorResult(`Search failed: ${(e as Error).message}`);
    }
  },
);

server.tool(
  'get_prices',
  'Get price observations and stats for a product. Optionally filter by country. Returns individual observations and min/avg/count stats per country.',
  {
    barcode: z.string().describe('Product barcode (8-14 digits)'),
    country: z.string().length(2).optional().describe('2-letter country code (e.g. "DE", "TR", "US")'),
  },
  async ({ barcode, country }) => {
    try {
      let path = `/api/prices?barcode=${barcode}`;
      if (country) path += `&country=${country}`;
      const prices = await api(path);
      return text(prices);
    } catch (e) {
      return errorResult(`Get prices failed: ${(e as Error).message}`);
    }
  },
);

server.tool(
  'submit_price',
  'Submit a price observation for a product at a specific store.',
  {
    barcode: z.string().describe('Product barcode (8-14 digits)'),
    country_code: z.string().length(2).describe('2-letter country code'),
    store_id: z.string().describe('Store ID (use list_stores to find valid IDs)'),
    observed_price: z.number().positive().describe('Price amount (positive number)'),
    currency: z.string().length(3).describe('3-letter currency code (e.g. "EUR", "TRY", "USD")'),
    package_quantity: z.number().positive().describe('Package size amount'),
    package_unit: z.enum(['g', 'kg', 'ml', 'l', 'pcs']).describe('Package unit'),
    observed_at: z.string().optional().describe('ISO 8601 date (defaults to now)'),
    product_variant_note: z.string().max(500).optional().describe('Optional note about the variant'),
  },
  async (input) => {
    try {
      const observation = await api('/api/prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return text(observation);
    } catch (e) {
      return errorResult(`Submit price failed: ${(e as Error).message}`);
    }
  },
);

server.tool(
  'get_world_prices',
  'Get aggregated world prices for a product from Open Food Facts global database. Shows price ranges across countries.',
  { barcode: z.string().describe('Product barcode (8-14 digits)') },
  async ({ barcode }) => {
    try {
      const result = await api(`/api/world-prices?barcode=${barcode}`);
      return text(result);
    } catch (e) {
      return errorResult(`World prices failed: ${(e as Error).message}`);
    }
  },
);

server.tool(
  'list_stores',
  'List available stores. Optionally filter by country.',
  {
    country: z.string().length(2).optional().describe('2-letter country code to filter stores'),
  },
  async ({ country }) => {
    try {
      let path = '/api/stores';
      if (country) path += `?country=${country}`;
      const stores = await api(path);
      return text(stores);
    } catch (e) {
      return errorResult(`List stores failed: ${(e as Error).message}`);
    }
  },
);

server.tool(
  'list_countries',
  'List all 27 supported countries with their default currencies and regions.',
  {},
  async () => {
    try {
      const countries = await api('/api/countries');
      return text(countries);
    } catch (e) {
      return errorResult(`List countries failed: ${(e as Error).message}`);
    }
  },
);

server.tool(
  'run_connectors',
  'Run all price data connectors (Open Food Facts, Kroger, Walmart, REWE, Migros, A101) to fetch fresh prices for a product in a specific country. Saves results to the database.',
  {
    barcode: z.string().describe('Product barcode (8-14 digits)'),
    country_code: z.string().length(2).describe('2-letter country code'),
  },
  async ({ barcode, country_code }) => {
    try {
      const result = await api('/api/connectors/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ barcode, country_code }),
      });
      return text(result);
    } catch (e) {
      return errorResult(`Run connectors failed: ${(e as Error).message}`);
    }
  },
);

// ─── Start ──────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
