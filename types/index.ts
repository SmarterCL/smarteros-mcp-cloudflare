export interface CloudflareConfig {
  apiToken: string;
  zoneId: string;
  zoneName: string; // e.g., "smarterbot.cl"
}

export interface TenantSubdomainRequest {
  tenantId: string;
  subdomain: string; // e.g., "cliente123" → cliente123.smarterbot.cl
  targetIp?: string; // Default to VPS IP
  proxied?: boolean; // Cloudflare proxy (default: true)
  ttl?: number; // Default: 1 (auto)
}

export interface SubdomainRecord {
  id: string;
  tenantId: string;
  subdomain: string;
  fullDomain: string;
  recordId: string;
  status: "active" | "pending" | "deleted";
  createdAt: Date;
  updatedAt: Date;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}
