'use server';

import { getSdk, type PayloadLike } from '@vritti/vap-sdk/payload';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { getCurrentParty } from './party.js';
import { resolvePayload } from './payload-adapter.js';
import { formField, type PartyActionState, returnToFrom, withPartyErrors } from './state.js';
import { mintPointer, pointerSecret, pointerSid, VISITOR_COOKIE, VISITOR_TTL_SECONDS } from './visitor-pointer.js';
import { resolveWorkspace, type VisitorSessionRow, visitorSessionExpiry, type Workspace } from './visitor-session.js';

// Changing where a visitor is shopping, as server actions a storefront imports directly.

// Chooses the store the visitor buys from, or clears the choice when the form names none.
export async function setStoreAction(_previous: PartyActionState, formData: FormData): Promise<PartyActionState> {
  const returnTo = returnToFrom(formData);
  const payload = await resolvePayload();
  const siteId = formField(formData, 'siteId') || null;

  const result = await withPartyErrors(payload, async () => {
    const current = await resolveWorkspace();
    if (siteId) {
      const organization = await getSdk(payload).structure.findSalesOrganization(current.salesOrganizationId);
      const channel = organization?.channels.find((entry) => entry.id === current.channelId);
      if (!channel?.deliveringSiteIds.includes(siteId)) {
        return { error: 'That store is not available.', field: 'siteId' };
      }
    }

    await writeWorkspace(payload, { ...current, siteId });
    // A signed-in visitor's cart follows the store they chose, so its lines ship from it
    const party = await getCurrentParty();
    if (party?.partyId) {
      await getSdk(payload)
        .forContext({ ...current, siteId, partyId: party.partyId })
        .cart.selectStore(siteId);
    }
    return { ok: true };
  });

  revalidatePath(returnTo);
  return result;
}

// Switches the sales organization and channel the visitor buys through; the store choice starts over.
export async function setSalesChannelAction(
  _previous: PartyActionState,
  formData: FormData,
): Promise<PartyActionState> {
  const returnTo = returnToFrom(formData);
  const payload = await resolvePayload();
  const salesOrganizationId = formField(formData, 'salesOrganizationId');
  const channelId = formField(formData, 'channelId');
  if (!salesOrganizationId || !channelId) return { error: 'Nothing was chosen.' };

  const result = await withPartyErrors(payload, async () => {
    const organization = await getSdk(payload).structure.findSalesOrganization(salesOrganizationId);
    if (!organization?.channels.some((entry) => entry.id === channelId)) {
      return { error: 'That is not available.', field: 'channelId' };
    }

    await writeWorkspace(payload, { salesOrganizationId: organization.id, channelId, siteId: null });
    return { ok: true };
  });

  revalidatePath(returnTo);
  return result;
}

// The same two switches in the plain-form shape: `<form action={switchStoreAction}>`.
export async function switchStoreAction(formData: FormData): Promise<void> {
  await setStoreAction({}, formData);
}

// The plain-form shape for the sales organization and channel switch.
export async function switchSalesChannelAction(formData: FormData): Promise<void> {
  await setSalesChannelAction({}, formData);
}

// The sid to write against, minting one when the visitor has none.
async function requirePointerSid(): Promise<string> {
  const secret = pointerSecret();
  const jar = await cookies();
  const existing = await pointerSid(jar.get(VISITOR_COOKIE)?.value, secret);
  if (existing) return existing;

  const pointer = await mintPointer(secret);
  jar.set(VISITOR_COOKIE, pointer, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: VISITOR_TTL_SECONDS,
  });
  // Non-null: it was just minted with this very secret, so it verifies by construction
  return (await pointerSid(pointer, secret)) as string;
}

// Writes the visitor's chosen context onto their session row, creating it on first use.
async function writeWorkspace(payload: PayloadLike, workspace: Workspace): Promise<void> {
  const sid = await requirePointerSid();

  const { docs } = await payload.find({
    collection: 'visitor-sessions',
    where: { sid: { equals: sid } },
    limit: 1,
    overrideAccess: true,
  });

  const existing = docs[0] as VisitorSessionRow | undefined;
  const data = { ...workspace, expiresAt: visitorSessionExpiry() };

  if (existing) {
    await payload.update({ collection: 'visitor-sessions', id: existing.id, data, overrideAccess: true });
    return;
  }

  await payload.create({ collection: 'visitor-sessions', data: { sid, ...data }, overrideAccess: true });
}
