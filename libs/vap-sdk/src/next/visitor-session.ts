import { VapError } from '@vritti/vap-sdk';
import { getSdk, type PayloadLike } from '@vritti/vap-sdk/payload';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { resolvePayload } from './payload-adapter.js';
import { pointerSecret, pointerSid, VISITOR_COOKIE, VISITOR_TTL_SECONDS } from './visitor-pointer.js';

export type Workspace = {
  // The sales organization the visitor buys from, and the channel they buy through; together they name the catalog
  salesOrganizationId: string;
  channelId: string;
  // The store the visitor chose to buy from; null when each line ships from its own site
  siteId: string | null;
};

// Reading the visitor's selling context, for a page that renders prices.
export const resolveWorkspace = cache(async (): Promise<Workspace> => {
  const payload = await resolvePayload();
  const sid = await pointerSid((await cookies()).get(VISITOR_COOKIE)?.value, pointerSecret());
  if (!sid) return seededWorkspace(payload);

  const { docs } = await payload.find({
    collection: 'visitor-sessions',
    where: { sid: { equals: sid }, expiresAt: { greater_than: new Date().toISOString() } },
    limit: 1,
    overrideAccess: true,
  });

  const session = docs[0] as VisitorSessionRow | undefined;
  if (!session) return seededWorkspace(payload);

  return {
    salesOrganizationId: session.salesOrganizationId,
    channelId: session.channelId,
    siteId: session.siteId ?? null,
  };
});

// The SDK bound to this request: the visitor's workspace, and a party when there is one.
export async function vapSdk(payload: PayloadLike, context: { partyId?: string } = {}) {
  return getSdk(payload).forContext({ ...context, ...(await resolveWorkspace()) });
}

// The context a visitor starts in: the configured sales organization and channel, else the first the organization
// offers, with no store chosen. The switchers move them from there
export const seededWorkspace = cache(async (payload: PayloadLike): Promise<Workspace> => {
  const sdk = getSdk(payload);
  const { salesOrganizationId, channelId } = sdk.defaults;
  const organizations = await sdk.structure.salesOrganizations();

  const organization = salesOrganizationId
    ? organizations.find((entry) => entry.id === salesOrganizationId)
    : organizations.find((entry) => entry.channels.length > 0);
  if (!organization) {
    throw new VapError(
      salesOrganizationId
        ? 'This storefront is configured with a sales organization it may not sell for — check the website in Vritti Cloud.'
        : 'This storefront has no sales organization to sell for — add one with a channel in Vritti Cloud.',
      'Not Configured',
      undefined,
    );
  }

  const channel = channelId ? organization.channels.find((entry) => entry.id === channelId) : organization.channels[0];
  if (!channel) {
    throw new VapError(
      `${organization.name} does not sell through the channel this storefront is set to — check the website in Vritti Cloud.`,
      'Not Configured',
      undefined,
    );
  }
  return { salesOrganizationId: organization.id, channelId: channel.id, siteId: null };
});

export type VisitorSessionRow = {
  id: string | number;
  sid: string;
  salesOrganizationId: string;
  channelId: string;
  siteId?: string | null;
  partyId?: string | null;
  expiresAt: string;
};

// `expiresAt` for a session minted now.
export function visitorSessionExpiry(): string {
  return new Date(Date.now() + VISITOR_TTL_SECONDS * 1000).toISOString();
}

// Stamps the signed-in party onto the visitor's session, so a store chosen while browsing stays theirs once they have
// an account.
export async function linkVisitorSession(payload: PayloadLike, partyId: string | null): Promise<void> {
  if (!partyId) return;

  const sid = await pointerSid((await cookies()).get(VISITOR_COOKIE)?.value, pointerSecret());
  if (!sid) return;

  const { docs } = await payload.find({
    collection: 'visitor-sessions',
    where: { sid: { equals: sid } },
    limit: 1,
    overrideAccess: true,
  });

  const session = docs[0] as VisitorSessionRow | undefined;
  if (!session || session.partyId === partyId) return;

  await payload.update({
    collection: 'visitor-sessions',
    id: session.id,
    data: { partyId },
    overrideAccess: true,
  });
}

// Unlinks the party on sign-out, keeping the session and what it chose.
export async function unlinkVisitorSession(payload: PayloadLike): Promise<void> {
  const sid = await pointerSid((await cookies()).get(VISITOR_COOKIE)?.value, pointerSecret());
  if (!sid) return;

  const { docs } = await payload.find({
    collection: 'visitor-sessions',
    where: { sid: { equals: sid } },
    limit: 1,
    overrideAccess: true,
  });

  const session = docs[0] as VisitorSessionRow | undefined;
  if (!session?.partyId) return;

  await payload.update({
    collection: 'visitor-sessions',
    id: session.id,
    data: { partyId: null },
    overrideAccess: true,
  });
}
