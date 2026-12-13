import type { DeliveryCheck, DeliveryStatus, PartyAddress } from '@vritti/vap-sdk';
import { getCurrentParty } from './party.js';
import { resolvePayload } from './payload-adapter.js';
import { vapSdk } from './visitor-session.js';

// Where the signed-in party's orders are delivered, for a storefront header's "Deliver to": the default address and
// the rest of the address book to switch between. Server-only; no directive, so it is a plain read, not an action.

export type DeliveryAddresses = {
  // The party's default delivery address (primary shipping), else their first; null with none saved
  current: PartyAddress | null;
  addresses: PartyAddress[];
};

// Null when nobody is signed in, or when core cannot be reached — a header shows nothing rather than failing the page
export async function getDeliveryAddresses(): Promise<DeliveryAddresses | null> {
  const party = await getCurrentParty();
  if (!party?.partyId) return null;
  try {
    const payload = await resolvePayload();
    const addresses = await (await vapSdk(payload, { partyId: party.partyId })).people.addresses();
    return { current: addresses.find((address) => address.isDefault) ?? addresses[0] ?? null, addresses };
  } catch {
    return null;
  }
}

export type DefaultAddressDeliveryCheck = { siteId: string; status: DeliveryStatus; codAvailable: boolean };

export type DefaultAddressDelivery = {
  pincode: string | null;
  checks: DefaultAddressDeliveryCheck[];
  failed: boolean;
};

const PINCODE = /^\d{6}$/;

const MAX_SITES_PER_CHECK = 20;

// Checks the signed-in party's default address against the given stores; a core failure answers every store UNKNOWN
export async function checkDefaultAddressDelivery(siteIds: string[]): Promise<DefaultAddressDelivery> {
  const unknown = (): DefaultAddressDeliveryCheck[] =>
    siteIds.map((siteId) => ({ siteId, status: 'UNKNOWN', codAvailable: false }));

  const party = await getCurrentParty();
  if (!party?.partyId) return { pincode: null, checks: unknown(), failed: false };

  let pincode: string | null = null;
  try {
    const payload = await resolvePayload();
    const sdk = await vapSdk(payload, { partyId: party.partyId });
    const addresses = await sdk.people.addresses();
    const address = addresses.find((entry) => entry.isDefault) ?? addresses[0];
    const postalCode = address?.postalCode?.trim() || null;
    pincode = postalCode;
    // Leaves a pincode core would refuse unchecked rather than failing the page
    if (!postalCode || !PINCODE.test(postalCode) || siteIds.length === 0) {
      return { pincode, checks: unknown(), failed: false };
    }

    const batches: string[][] = [];
    for (let start = 0; start < siteIds.length; start += MAX_SITES_PER_CHECK) {
      batches.push(siteIds.slice(start, start + MAX_SITES_PER_CHECK));
    }
    const answered = (await Promise.all(batches.map((batch) => sdk.delivery.check(postalCode, batch)))).flat();
    const bySite = new Map<string, DeliveryCheck>(answered.map((check) => [check.siteId, check]));
    return {
      pincode,
      checks: siteIds.map((siteId) => {
        const check = bySite.get(siteId);
        return { siteId, status: check?.status ?? 'UNKNOWN', codAvailable: check?.codAvailable ?? false };
      }),
      failed: false,
    };
  } catch {
    return { pincode, checks: unknown(), failed: true };
  }
}
