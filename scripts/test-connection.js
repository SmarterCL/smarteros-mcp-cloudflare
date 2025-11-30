#!/usr/bin/env node

/**
 * SMARTEROS MCP CLOUDFLARE - TEST CONNECTION
 * Verifica que las credenciales de Cloudflare sean correctas
 */

require('dotenv').config();
const { CloudflareMCP } = require('../dist/index');

async function testConnection() {
  console.log('🔧 Testing Cloudflare MCP Connection...\n');

  const config = {
    apiToken: process.env.CLOUDFLARE_API_TOKEN,
    zoneId: process.env.CLOUDFLARE_ZONE_ID,
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    primaryDomain: process.env.PRIMARY_DOMAIN || 'smarterbot.cl',
  };

  // Validar que existan las credenciales
  if (!config.apiToken || config.apiToken === 'your_api_token_here') {
    console.error('❌ CLOUDFLARE_API_TOKEN no configurado');
    console.log('\n💡 Copia .env.example a .env y configura tus credenciales');
    process.exit(1);
  }

  if (!config.zoneId || config.zoneId === 'your_zone_id_here') {
    console.error('❌ CLOUDFLARE_ZONE_ID no configurado');
    process.exit(1);
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Credenciales de Supabase no configuradas');
    process.exit(1);
  }

  try {
    const mcp = new CloudflareMCP(config, supabaseUrl, supabaseKey);

    // Test 1: Health check
    console.log('📡 Test 1: Cloudflare Health Check');
    const health = await mcp.healthCheck();
    console.log(health.healthy ? '✅' : '❌', health.message);

    if (!health.healthy) {
      console.error('\n❌ No se pudo conectar a Cloudflare');
      process.exit(1);
    }

    // Test 2: Validar dominio
    console.log('\n🔍 Test 2: Domain Validation');
    const validation = await mcp.validateDomain('test-tenant', config.primaryDomain);
    console.log('✅ Validation result:', validation);

    // Test 3: Listar dominios del tenant root
    const rootTenantId = process.env.SMARTERMCP_TENANT_ID;
    if (rootTenantId) {
      console.log('\n📋 Test 3: List Root Tenant Domains');
      const domains = await mcp.listTenantDomains(rootTenantId);
      console.log(`✅ Found ${domains.length} domains for root tenant`);
      if (domains.length > 0) {
        console.log('   Domains:', domains.map(d => d.subdomain || d.domain).join(', '));
      }
    }

    console.log('\n✅ All tests passed! MCP is ready.');
    console.log('\n💡 Next steps:');
    console.log('   - Run: npm run provision -- --tenant=TENANT_ID --slug=mycompany');
    console.log('   - Or use the API endpoint: POST /api/tenant/provision-domain');
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  }
}

testConnection();
