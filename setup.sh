#!/bin/bash

# =========================================================
# SMARTEROS MCP CLOUDFLARE - QUICK SETUP
# =========================================================

set -e

echo "🚀 SmarterOS MCP Cloudflare - Quick Setup"
echo "=========================================="
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "📝 Creating .env from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env with your Cloudflare credentials"
    echo ""
    echo "Required fields:"
    echo "  - CLOUDFLARE_API_TOKEN"
    echo "  - CLOUDFLARE_ZONE_ID"
    echo "  - CLOUDFLARE_ACCOUNT_ID"
    echo "  - SUPABASE_SERVICE_ROLE_KEY"
    echo ""
    echo "After editing, run this script again."
    exit 0
fi

# Load env
source .env

# Validate credentials
if [ "$CLOUDFLARE_API_TOKEN" = "your_api_token_here" ]; then
    echo "❌ CLOUDFLARE_API_TOKEN not configured"
    echo "💡 Edit .env and add your Cloudflare API token"
    exit 1
fi

if [ "$CLOUDFLARE_ZONE_ID" = "your_zone_id_here" ]; then
    echo "❌ CLOUDFLARE_ZONE_ID not configured"
    exit 1
fi

echo "✅ Credentials found"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install
echo ""

# Build
echo "🔨 Building TypeScript..."
npm run build
echo ""

# Test connection
echo "🧪 Testing Cloudflare connection..."
npm run test
echo ""

echo "✅ Setup complete!"
echo ""
echo "💡 Next steps:"
echo "   1. Test with dry-run:"
echo "      npm run provision -- --tenant=YOUR_TENANT_ID --slug=test --dry-run"
echo ""
echo "   2. Create real subdomain:"
echo "      npm run provision -- --tenant=YOUR_TENANT_ID --slug=company-name"
echo ""
echo "   3. Integrate with tenant-api"
echo "      See README.md for API integration details"
echo ""
