import { VapError } from './errors.js';
import type { ResponseCacheStore } from './transport/response-cache-store.js';

export type VapSdkConfig = {
  endpoint: string;

  clientId: string;
  clientSecret: string;

  // The sales organization this storefront sells for, and the channel it sells through
  salesOrganizationId?: string;
  channelId?: string;

  siteId?: string;
  legalEntityId?: string;

  siteTypes?: string[];

  fetch?: typeof fetch;

  responseCache?: ResponseCacheStore;

  // TTL for a cached operation that names none. `0` turns caching off.
  responseCacheTtlSeconds?: number;
};

export type RequestContext = {
  partyId?: string;

  salesOrganizationId?: string | null;

  siteId?: string | null;

  legalEntityId?: string | null;
};

export type SdkContext = RequestContext & {
  // The channel of the sales organization the storefront sells through; with it, the catalog, cart and prices
  channelId?: string | null;
};

// The context an ORG-level operation sends: who it acts for, and no workspace.
export function withoutWorkspace({ partyId }: RequestContext): RequestContext {
  return partyId ? { partyId } : {};
}

export type WorkspaceScope = 'org' | 'le' | 'site' | 'salesOrg';

const SCOPE_SETTING = { le: 'legalEntityId', site: 'siteId', salesOrg: 'salesOrganizationId' } as const;

// The context for a request made at `scope`: the party, plus only the workspace header that scope names.
export function contextForScope(context: RequestContext, scope: WorkspaceScope): RequestContext {
  const base = withoutWorkspace(context);
  if (scope === 'org') return base;

  const setting = SCOPE_SETTING[scope];
  const id = context[setting];
  if (!id) {
    throw new VapError(
      `This request needs \`${setting}\` — set it on createVapSdk or pass it to forContext.`,
      'Not Configured',
      undefined,
    );
  }
  return { ...base, [setting]: id };
}

// The channel a selling request names, refused when the storefront has none.
export function requireChannel(channelId: string | null | undefined): string {
  if (!channelId) {
    throw new VapError(
      'This request needs `channelId` — set it on createVapSdk or pass it to forContext.',
      'Not Configured',
      undefined,
    );
  }
  return channelId;
}

export type Money = {
  currency: string;
  value: string;
};

export const OTP_CHANNELS = { WHATSAPP: 'whatsapp', SMS: 'sms' } as const;

export type OtpChannel = (typeof OTP_CHANNELS)[keyof typeof OTP_CHANNELS];

export type SendOtpResult = {
  sent: boolean;
  expiresAt: string;
  resendAvailableAt: string;
  codeLength: number;
};
