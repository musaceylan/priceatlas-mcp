# PriceAtlas MCP Server

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that exposes the PriceAtlas food price tracking API as tools for AI assistants.

Query global food prices, search products by barcode or name, compare costs across 27 countries, and trigger real-time price scraping — all from Claude Code or any MCP-compatible client.

## Tools

| Tool | Description |
|------|-------------|
| `lookup_product` | Look up a product by barcode (EAN/UPC) via Open Food Facts |
| `search_products` | Search products by name |
| `get_prices` | Get price observations and min/avg stats, optionally filtered by country |
| `submit_price` | Submit a price observation for a product at a store |
| `get_world_prices` | Get aggregated global prices from Open Food Facts |
| `list_stores` | List available stores (68 across 27 countries) |
| `list_countries` | List all 27 supported countries with currencies |
| `run_connectors` | Scrape fresh prices from 6 sources (OFF, Kroger, Walmart, REWE, Migros, A101) |

## Prerequisites

The PriceAtlas API must be running. This MCP server is a thin wrapper that calls the API over HTTP.

```bash
# Clone and run PriceAtlas API (private repo)
cd PriceAtlas
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev  # starts API on port 4000
```

## Setup

### Install

```bash
git clone git@github.com:musaceylan/priceatlas-mcp.git
cd priceatlas-mcp
npm install
npm run build
```

### Register with Claude Code

Add to `~/.claude/settings.json`:

```json
{
  "mcpServers": {
    "priceatlas": {
      "command": "node",
      "args": ["/path/to/priceatlas-mcp/dist/index.js"],
      "env": {
        "PRICEATLAS_API_URL": "http://localhost:4000"
      }
    }
  }
}
```

Restart Claude Code to pick up the new MCP server.

## Configuration

| Env Variable | Default | Description |
|-------------|---------|-------------|
| `PRICEATLAS_API_URL` | `http://localhost:4000` | Base URL of the PriceAtlas API |

## Example Usage

Once registered, you can ask Claude things like:

- "Look up barcode 8690637050602"
- "What's the cheapest milk in Germany?"
- "Compare Nutella prices between Turkey and the US"
- "Run all connectors for barcode 4005808262151 in DE"
- "List all stores in Turkey"

## Data Sources

The server aggregates data from:

- **Open Food Facts** — Global product database + crowdsourced prices
- **Kroger** — US grocery chain (requires API keys)
- **Walmart** — US retail (requires API key)
- **REWE** — German supermarket
- **Migros** — Turkish supermarket
- **A101** — Turkish discount store

## License

MIT
