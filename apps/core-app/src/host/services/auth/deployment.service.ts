import { config } from '../../config/env';
import type { CloudDeploymentDto, CloudDeploymentsResponse, Deployment } from '../../types/deployment';

const DEPLOYMENTS_ENDPOINT = 'cloud-api/deployments/all';

interface ParsedApiBaseURL {
  protocol: string;
  hostname: string;
  port: string;
}

// Discovers deployments from the cloud catalog via global fetch, before any tenant/deployment is selected.
export function getDeployments(): Promise<Deployment[]> {
  const url = `${config.api.deploymentsBaseUrl.replace(/\/$/, '')}/${DEPLOYMENTS_ENDPOINT}`;

  return fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load deployments (${response.status})`);
      }
      return response.json() as Promise<CloudDeploymentsResponse>;
    })
    .then((data) => data.result.map(mapDeployment));
}

export function buildOrganizationApiBaseURL(deploymentBaseURL: string, subdomain: string): string {
  const normalizedSubdomain = subdomain.trim().toLowerCase();
  if (config.api.devBaseUrl) {
    return `${config.api.devBaseUrl}/${normalizedSubdomain}`;
  }

  const parsed = tryParseApiBaseURL(deploymentBaseURL);

  if (!normalizedSubdomain || !parsed) {
    return ensureOrigin(deploymentBaseURL);
  }

  const baseHostname = parsed.hostname.startsWith('api.') ? parsed.hostname.slice(4) : parsed.hostname;
  const tenantHostname = baseHostname.startsWith(`${normalizedSubdomain}.`)
    ? baseHostname
    : `${normalizedSubdomain}.${baseHostname}`;

  // An organization's own address serves the website; the server is under /api there
  return `${formatOrigin(parsed.protocol, tenantHostname, parsed.port)}/api`;
}

export function buildPublicApiBaseURL(deploymentBaseURL: string): string {
  if (config.api.devBaseUrl) {
    return `${config.api.devBaseUrl}/api`;
  }

  const parsed = tryParseApiBaseURL(deploymentBaseURL);
  if (!parsed) {
    return deploymentBaseURL;
  }

  const hostname = parsed.hostname.startsWith('api.') ? parsed.hostname : `api.${parsed.hostname}`;

  return formatOrigin(parsed.protocol, hostname, parsed.port);
}

// The address a stored session goes on with. In development it follows this computer when its IP changes, and is null for
// one that was not stored through the dev server
export function resolveStoredApiBaseURL(storedBaseURL: string): string | null {
  if (!config.api.devBaseUrl) return storedBaseURL;

  const organization = /\/core-api\/([^/]+)$/.exec(storedBaseURL)?.[1];
  return organization ? `${config.api.devBaseUrl}/${organization}` : null;
}

function mapDeployment(deployment: CloudDeploymentDto): Deployment {
  return {
    ...deployment,
    url: ensureOrigin(deployment.url),
  };
}

function ensureOrigin(url: string): string {
  const parsed = tryParseApiBaseURL(url);
  if (!parsed) {
    return url;
  }

  return formatOrigin(parsed.protocol, parsed.hostname, parsed.port);
}

function formatOrigin(protocol: string, hostname: string, port: string): string {
  return `${protocol}//${hostname}${port ? `:${port}` : ''}`;
}

function tryParseApiBaseURL(url: string): ParsedApiBaseURL | null {
  try {
    const parsed = new globalThis.URL(url) as unknown as ParsedApiBaseURL;
    return {
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port,
    };
  } catch {
    return null;
  }
}
