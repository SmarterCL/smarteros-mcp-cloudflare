#!/usr/bin/env node

/**
 * SMARTEROS MCP CLOUDFLARE - PROVISION TENANT SUBDOMAIN
 * Crea un subdominio automáticamente para un tenant
 */

require('dotenv').config();
const { CloudflareMCP } = require('../dist/index');

const args = process.argv.slice(2);
const getArg = (name) => {
  const arg = args.find(a => a.startsWith(`--${name}=`));
  return arg ? arg.split('=')[1] : null;
};

async function provisionTenant() {
  const tenantId = getArg('tenant');
  const slug = getArg('slug');
  const domain = getArg('domain') || process.env.PRIMARY_DOMAIN || 'smarterbot.cl';
  const dryRun = args.includes('--dry-run');

  if (!tenantId || !slug) {
    console.error('❌ Uso: npm run provision -- --tenant=TENANT_ID --slug=company-name [--domain=smarterbot.cl] [--dry-run]');
    console.log('\nEjemplo:');
    console.log('  npm run provision -- --tenant=d2f2a7e0-c328-41e7-babf-1788cccbc0a5 --slug=nunex --dry-run');
    process.exit(1);
  }

  console.log('🚀 Provisioning Tenant Subdomain...\n');
  console.log(`   Tenant ID: ${tenantId}`);
  console.log(`   Slug:      ${slug}`);
  console.log(`   Domain:    ${slug}.${domain}`);
  console.log(`   Mode:      ${dryRun ? 'DRY RUN' : 'PRODUCTION'}\n`);

  const config = {
    apiToken: process.env.CLOUDFLARE_API_TOKEN,
    zoneId: process.env.CLOUDFLARE_ZONE_ID,
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    primaryDomain: domain,
  };

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!config.apiToken || !config.zoneId || !supabaseUrl || !supabaseKey) {
    console.error('❌ Credenciales no configuradas. Verifica tu archivo .env');
    process.exit(1);
  }

  try {
    const mcp = new CloudflareMCP(config, supabaseUrl, supabaseKey, dryRun);

    // Paso 1: Validar
    console.log('🔍 Step 1: Validating domain...');
    const validation = await mcp.validateDomain(slug, domain);
    
    if (!validation.valid || !validation.available) {
      console.error(`❌ Domain validation failed: ${validation.reason}`);
      if (validation.suggestions) {
        console.log('💡 Suggestions:', validation.suggestions.join(', '));
      }
      process.exit(1);
    }
    console.log('✅ Domain is valid and available\n');

    // Paso 2: Crear subdominio
    console.log('🔨 Step 2: Creating subdomain...');
    const result = await mcp.createTenantSubdomain({
      tenantId,
      tenantSlug: slug,
      domain,
      type: 'CNAME',
      target: domain,
      ttl: 3600,
      proxied: true,
    });

    if (!result.success) {
      console.error(`❌ Failed to create subdomain: ${result.error}`);
      process.exit(1);
    }

    console.log('✅ Subdomain created successfully!\n');
    console.log('📋 Details:');
    console.log(`   Subdomain:  ${result.subdomain}`);
    console.log(`   Record ID:  ${result.recordId}`);
    console.log(`   Created At: ${result.metadata?.createdAt}`);
    console.log(`   Proxied:    ${result.metadata?.proxied}`);
    console.log(`   TTL:        ${result.metadata?.ttl}s`);

    if (dryRun) {
      console.log('\n⚠️  DRY RUN MODE - No real changes were made');
      console.log('💡 Remove --dry-run flag to apply changes');
    } else {
      console.log('\n🎉 Tenant domain is now active!');
      console.log(`🌐 Access at: https://${result.subdomain}`);
      console.log('\n💡 Next: Update your Caddy/Nginx config to route this subdomain');
    }

  } catch (error) {
    console.error('\n❌ Provisioning failed:', error.message);
    if (process.env.DEBUG === 'true') {
      console.error(error);
    }
    process.exit(1);
  }
}

provisionTenant();
