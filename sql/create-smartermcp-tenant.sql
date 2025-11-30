-- =========================================================
-- CREAR TENANT SMARTERMCP (Infraestructura Core)
-- =========================================================

BEGIN;

-- Crear tenant SmarterMCP Infrastructure
SELECT create_tenant_minimal(
    '00.000.000-0',
    'SmarterMCP',
    'mcp@smarterbot.cl'
) AS smartermcp_id \gset;

-- Activar estado permanente
UPDATE tenants 
SET status='active', 
    plan='infrastructure',
    trial_expires_at=NULL
WHERE id=:'smartermcp_id';

-- Activar productos core (sin trial)
SELECT activate_default_products_for_tenant(
    :'smartermcp_id',
    NULL
);

-- Registrar dominio principal
INSERT INTO tenant_domains (tenant_id, domain, domain_type, verified, is_active)
VALUES 
    (:'smartermcp_id', 'smarterbot.cl', 'primary', true, true),
    (:'smartermcp_id', 'smos.cl', 'primary', true, true)
ON CONFLICT DO NOTHING;

-- Registrar integración MCP-Cloudflare
INSERT INTO tenant_integrations (tenant_id, integration_type, external_id, external_ref, is_active)
VALUES
    (
        :'smartermcp_id',
        'other',
        'mcp-cloudflare',
        jsonb_build_object(
            'module', 'mcp-cloudflare',
            'version', '1.0.0',
            'description', 'DNS automation for tenant provisioning',
            'permissions', jsonb_build_array('dns:write', 'zone:read')
        ),
        true
    )
ON CONFLICT DO NOTHING;

-- Verificar resultado
SELECT 
    id,
    rut,
    business_name,
    status,
    plan,
    created_at
FROM tenants
WHERE rut = '00.000.000-0';

COMMIT;

-- =========================================================
-- INSTRUCCIONES DE EJECUCIÓN
-- =========================================================
-- Ejecutar en Supabase SQL Editor:
-- 1. Copiar todo este archivo
-- 2. Pegar en el editor
-- 3. Ejecutar
-- 4. Copiar el tenant_id generado (smartermcp_id)
-- 5. Actualizar .env con SMARTERMCP_TENANT_ID
-- =========================================================
