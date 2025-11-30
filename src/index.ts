// =========================================================
// SMARTEROS MCP CLOUDFLARE - MAIN MODULE
// =========================================================

import Cloudflare from 'cloudflare';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  CloudflareConfig,
  SubdomainRequest,
  SubdomainResponse,
  DomainValidation,
  TenantDomain
} from '../types';

export class CloudflareMCP {
  private cf: Cloudflare;
  private supabase: SupabaseClient;
  private config: CloudflareConfig;
  private dryRun: boolean;

  constructor(config: CloudflareConfig, supabaseUrl: string, supabaseKey: string, dryRun = false) {
    this.config = config;
    this.dryRun = dryRun;
    
    this.cf = new Cloudflare({
      apiToken: config.apiToken,
    });

    this.supabase = createClient(supabaseUrl, supabaseKey);

    console.log(`[CloudflareMCP] Initialized ${dryRun ? '(DRY RUN MODE)' : ''}`);
  }

  /**
   * Valida si un subdominio está disponible
   */
  async validateDomain(subdomain: string, domain: string): Promise<DomainValidation> {
    const fullDomain = `${subdomain}.${domain}`;

    // Validar formato
    const domainRegex = /^[a-z0-9-]+$/;
    if (!domainRegex.test(subdomain)) {
      return {
        valid: false,
        available: false,
        reason: 'Formato inválido. Solo letras minúsculas, números y guiones.',
      };
    }

    // Validar blacklist
    const blacklist = ['www', 'api', 'admin', 'root', 'system', 'test', 'demo'];
    if (blacklist.includes(subdomain)) {
      return {
        valid: false,
        available: false,
        reason: 'Subdominio reservado',
      };
    }

    // Verificar disponibilidad en Cloudflare
    try {
      const records = await this.cf.dns.records.list({
        zone_id: this.config.zoneId,
        name: fullDomain,
      });

      if (records.result && records.result.length > 0) {
        return {
          valid: true,
          available: false,
          reason: 'Subdominio ya existe',
          suggestions: [`${subdomain}-1`, `${subdomain}-2`, `${subdomain}-cl`],
        };
      }

      // Verificar en Supabase
      const { data } = await this.supabase
        .from('tenant_domains')
        .select('*')
        .eq('domain', domain)
        .eq('subdomain', `${subdomain}.${domain}`)
        .eq('is_active', true)
        .maybeSingle();

      if (data) {
        return {
          valid: true,
          available: false,
          reason: 'Subdominio ya asignado a otro tenant',
        };
      }

      return {
        valid: true,
        available: true,
      };
    } catch (error) {
      console.error('[validateDomain] Error:', error);
      return {
        valid: false,
        available: false,
        reason: 'Error al validar disponibilidad',
      };
    }
  }

  /**
   * Crear subdominio para un tenant
   */
  async createTenantSubdomain(request: SubdomainRequest): Promise<SubdomainResponse> {
    const fullDomain = `${request.tenantSlug}.${request.domain}`;

    console.log(`[createTenantSubdomain] Creating: ${fullDomain} for tenant ${request.tenantId}`);

    // Validar primero
    const validation = await this.validateDomain(request.tenantSlug, request.domain);
    if (!validation.valid || !validation.available) {
      return {
        success: false,
        subdomain: fullDomain,
        error: validation.reason,
      };
    }

    if (this.dryRun) {
      console.log('[DRY RUN] Would create DNS record:', {
        type: request.type || 'CNAME',
        name: fullDomain,
        content: request.target || 'smarterbot.cl',
      });

      return {
        success: true,
        subdomain: fullDomain,
        recordId: 'dry-run-id',
        metadata: {
          createdAt: new Date().toISOString(),
          tenantId: request.tenantId,
          proxied: request.proxied ?? true,
          ttl: request.ttl ?? 3600,
        },
      };
    }

    try {
      // Crear registro DNS en Cloudflare
      const record = await this.cf.dns.records.create({
        zone_id: this.config.zoneId,
        type: request.type || 'CNAME',
        name: fullDomain,
        content: request.target || this.config.primaryDomain,
        ttl: request.ttl || 3600,
        proxied: request.proxied ?? true,
      });

      if (!record.result) {
        throw new Error('Cloudflare no devolvió resultado');
      }

      // Registrar en Supabase
      await this.supabase.from('tenant_domains').insert({
        tenant_id: request.tenantId,
        domain: request.domain,
        subdomain: fullDomain,
        domain_type: 'primary',
        verified: true,
        is_active: true,
        cloudflare_record_id: record.result.id,
      });

      console.log(`[createTenantSubdomain] ✅ Created: ${fullDomain}`);

      return {
        success: true,
        subdomain: fullDomain,
        recordId: record.result.id,
        metadata: {
          createdAt: new Date().toISOString(),
          tenantId: request.tenantId,
          proxied: record.result.proxied,
          ttl: record.result.ttl,
        },
      };
    } catch (error) {
      console.error('[createTenantSubdomain] Error:', error);
      return {
        success: false,
        subdomain: fullDomain,
        error: error instanceof Error ? error.message : 'Error desconocido',
      };
    }
  }

  /**
   * Eliminar subdominio de un tenant
   */
  async deleteTenantSubdomain(tenantId: string, subdomain: string): Promise<SubdomainResponse> {
    console.log(`[deleteTenantSubdomain] Deleting: ${subdomain} for tenant ${tenantId}`);

    try {
      // Buscar en Supabase
      const { data: domainData } = await this.supabase
        .from('tenant_domains')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('subdomain', subdomain)
        .maybeSingle();

      if (!domainData || !domainData.cloudflare_record_id) {
        return {
          success: false,
          subdomain,
          error: 'Dominio no encontrado o sin record_id',
        };
      }

      if (this.dryRun) {
        console.log('[DRY RUN] Would delete DNS record:', domainData.cloudflare_record_id);
        return {
          success: true,
          subdomain,
          recordId: domainData.cloudflare_record_id,
        };
      }

      // Eliminar de Cloudflare
      await this.cf.dns.records.delete(
        domainData.cloudflare_record_id,
        { zone_id: this.config.zoneId }
      );

      // Marcar como inactivo en Supabase
      await this.supabase
        .from('tenant_domains')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', domainData.id);

      console.log(`[deleteTenantSubdomain] ✅ Deleted: ${subdomain}`);

      return {
        success: true,
        subdomain,
        recordId: domainData.cloudflare_record_id,
      };
    } catch (error) {
      console.error('[deleteTenantSubdomain] Error:', error);
      return {
        success: false,
        subdomain,
        error: error instanceof Error ? error.message : 'Error desconocido',
      };
    }
  }

  /**
   * Listar todos los dominios de un tenant
   */
  async listTenantDomains(tenantId: string): Promise<TenantDomain[]> {
    const { data, error } = await this.supabase
      .from('tenant_domains')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('is_active', true);

    if (error) {
      console.error('[listTenantDomains] Error:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Health check - verifica conectividad con Cloudflare
   */
  async healthCheck(): Promise<{ healthy: boolean; message: string }> {
    try {
      const zones = await this.cf.zones.list({ per_page: 1 });
      return {
        healthy: true,
        message: `Conectado a Cloudflare. Zonas disponibles: ${zones.result?.length || 0}`,
      };
    } catch (error) {
      return {
        healthy: false,
        message: error instanceof Error ? error.message : 'Error de conexión',
      };
    }
  }
}

export * from '../types';
