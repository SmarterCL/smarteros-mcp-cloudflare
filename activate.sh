#!/bin/bash
# =========================================================
# SMARTEROS MCP CLOUDFLARE - ACTIVATION SCRIPT
# =========================================================

set -e

echo "🔧 Activando MCP Cloudflare..."

# 1. Verificar token
echo "✓ Verificando Cloudflare API Token..."
curl -s "https://api.cloudflare.com/client/v4/user/tokens/verify" \
  -H "Authorization: Bearer tLFHLAQnpmC0y9xfEVQhRQ0xISSCYohGdQRtJoHw" | jq .

# 2. Listar zonas disponibles
echo ""
echo "✓ Zonas disponibles:"
curl -s "https://api.cloudflare.com/client/v4/zones" \
  -H "Authorization: Bearer tLFHLAQnpmC0y9xfEVQhRQ0xISSCYohGdQRtJoHw" | jq -r '.result[] | "\(.name): \(.id)"'

# 3. Instalar dependencias
echo ""
echo "✓ Instalando dependencias..."
npm install

# 4. Compilar TypeScript
echo "✓ Compilando módulo..."
npm run build

# 5. Test de conectividad
echo ""
echo "✓ Testing conectividad..."
node -e "
const { CloudflareMCP } = require('./dist/index.js');
const mcp = new CloudflareMCP(
  {
    apiToken: 'tLFHLAQnpmC0y9xfEVQhRQ0xISSCYohGdQRtJoHw',
    zoneId: '2cd9e927c040cd0351c908068f81b069',
    primaryDomain: 'smarterbot.cl'
  },
  'https://rjfcmmzjlguiititkmyh.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

mcp.healthCheck().then(result => {
  console.log('Health check:', result);
  process.exit(result.healthy ? 0 : 1);
});
"

echo ""
echo "✅ MCP Cloudflare activado y funcionando!"
echo ""
echo "Comandos disponibles:"
echo "  npm run test          # Ejecutar tests"
echo "  npm run create-domain # Crear subdominio de prueba"
echo ""
