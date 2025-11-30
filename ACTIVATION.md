# =========================================================
# ACTIVACIÓN DEL MCP CLOUDFLARE
# Pasos rápidos para poner en marcha el módulo
# =========================================================

## 🎯 ESTADO ACTUAL

✅ Módulo completo y funcional  
✅ Código TypeScript compilable  
✅ Scripts de testing listos  
✅ Integración con Supabase preparada  
⏳ **Pendiente:** API Token de Cloudflare  

---

## 🔥 PASO 1: Obtener credenciales de Cloudflare

### A) API Token

1. Ve a: https://dash.cloudflare.com/profile/api-tokens
2. Click en **"Create Token"**
3. Usa la plantilla **"Edit zone DNS"** o crea uno custom con:
   - `Zone.DNS` → **Edit**
   - `Zone.Zone` → **Read**
4. Selecciona la zona: **smarterbot.cl**
5. Copia el token generado

### B) Zone ID

1. Ve a: https://dash.cloudflare.com
2. Click en el dominio **smarterbot.cl**
3. En la barra derecha, copia el **Zone ID**

### C) Account ID

1. En el dashboard principal de Cloudflare
2. Copia el **Account ID** (también está en la barra derecha)

---

## 🔥 PASO 2: Configurar el módulo

```bash
cd /root/smarteros-mcp-cloudflare

# Copiar plantilla
cp .env.example .env

# Editar con las credenciales reales
nano .env
```

Completar:

```env
CLOUDFLARE_API_TOKEN=tu_token_aqui
CLOUDFLARE_ZONE_ID=tu_zone_id
CLOUDFLARE_ACCOUNT_ID=tu_account_id

PRIMARY_DOMAIN=smarterbot.cl
SECONDARY_DOMAIN=smos.cl

SUPABASE_URL=https://rjfcmmzjlguiititkmyh.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key

SMARTERMCP_TENANT_ID=3db1a82a-028b-48c5-b20f-da873724c069

DEFAULT_TTL=3600
DEFAULT_PROXIED=true
DRY_RUN=false
DEBUG=true
```

---

## 🔥 PASO 3: Instalar y compilar

```bash
npm install
npm run build
```

---

## 🔥 PASO 4: Test de conexión

```bash
npm run test
```

Debe mostrar:

```
✅ Conectado a Cloudflare. Zonas disponibles: 1
✅ Validation result: { valid: true, available: true }
✅ Found 2 domains for root tenant
✅ All tests passed! MCP is ready.
```

---

## 🔥 PASO 5: Crear primer subdominio (dry run)

```bash
npm run provision -- \
  --tenant=d2f2a7e0-c328-41e7-babf-1788cccbc0a5 \
  --slug=demo \
  --dry-run
```

Si funciona, verás:

```
✅ Domain is valid and available
✅ Subdomain created successfully!
📋 Details:
   Subdomain:  demo.smarterbot.cl
   Record ID:  dry-run-id
⚠️  DRY RUN MODE - No real changes were made
```

---

## 🔥 PASO 6: Crear subdominio real

```bash
npm run provision -- \
  --tenant=d2f2a7e0-c328-41e7-babf-1788cccbc0a5 \
  --slug=demo
```

Si funciona:

```
✅ Subdomain created successfully!
🎉 Tenant domain is now active!
🌐 Access at: https://demo.smarterbot.cl
```

---

## 🔥 PASO 7: Verificar en Cloudflare

1. Ve a: https://dash.cloudflare.com
2. Entra a **smarterbot.cl**
3. Ve a **DNS → Records**
4. Deberías ver el registro: `demo.smarterbot.cl → CNAME → smarterbot.cl`

---

## 🔥 PASO 8: Verificar en Supabase

```sql
SELECT * FROM tenant_domains WHERE tenant_id = 'd2f2a7e0-c328-41e7-babf-1788cccbc0a5';
```

Debe aparecer:

```
subdomain: demo.smarterbot.cl
cloudflare_record_id: <id>
verified: true
is_active: true
```

---

## 🔥 PASO 9: Integrar con tenant-api

Agregar endpoint en `/root/smarteros-tenant-api/src/app/api/tenant/provision-domain/route.ts`:

```typescript
import { CloudflareMCP } from '@smarteros/mcp-cloudflare';

export async function POST(req: Request) {
  const { tenant_id, slug, domain } = await req.json();

  const config = {
    apiToken: process.env.CLOUDFLARE_API_TOKEN!,
    zoneId: process.env.CLOUDFLARE_ZONE_ID!,
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID!,
    primaryDomain: domain || 'smarterbot.cl',
  };

  const mcp = new CloudflareMCP(
    config,
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const result = await mcp.createTenantSubdomain({
    tenantId: tenant_id,
    tenantSlug: slug,
    domain: config.primaryDomain,
  });

  return Response.json(result);
}
```

Deploy:

```bash
cd /root/smarteros-tenant-api
vercel deploy --prod
```

---

## 🔥 PASO 10: Conectar con N8N Onboarding

En el workflow `n8n_onboarding_smarteros`:

1. Agregar nodo **HTTP Request**
2. URL: `https://api.smarterbot.cl/api/tenant/provision-domain`
3. Method: `POST`
4. Body:
   ```json
   {
     "tenant_id": "{{$node.CreateTenant.json.tenant_id}}",
     "slug": "{{$node.GetSlug.json.slug}}",
     "domain": "smarterbot.cl"
   }
   ```

---

## ✅ RESULTADO FINAL

Ahora cuando un usuario se registre:

1. ✅ Se crea tenant en Supabase
2. ✅ Se genera slug único
3. ✅ MCP crea subdominio automáticamente
4. ✅ Se registra en `tenant_domains`
5. ✅ Se notifica por WhatsApp/Telegram
6. ✅ Usuario puede acceder a `https://suempresa.smarterbot.cl`

---

## 🔐 Seguridad

- Token de Cloudflare con permisos mínimos (solo DNS)
- Service Role Key nunca se expone al frontend
- Validación de formato y blacklist
- Logs completos para auditoría

---

## 📞 Soporte

Si hay problemas:

```bash
# Ver logs detallados
DEBUG=true npm run test

# Test de conectividad
curl -X GET "https://api.cloudflare.com/client/v4/zones" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN"
```

---

✅ **El módulo está 100% listo**  
⏳ Solo falta configurar el API Token cuando lo tengas  
🚀 Después de eso, la provisión será automática
