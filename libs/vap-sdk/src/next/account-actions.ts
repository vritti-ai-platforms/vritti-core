'use server';

import { checkAddress } from '@vritti/quantum-ui/address';
import { revalidatePath } from 'next/cache';
import { requireParty } from './party.js';
import { resolvePayload, vapNextConfig } from './payload-adapter.js';
import { formField, type PartyActionState, returnToFrom, withPartyErrors } from './state.js';
import { vapSdk } from './visitor-session.js';

// A party's own details and address book, as server actions a storefront imports directly.

const accountRoute = (config: { routes: { account?: string } }) => config.routes.account ?? '/account';
const addressesRoute = (config: { routes: { addresses?: string } }) => config.routes.addresses ?? '/account/addresses';

// The fields, as core takes them; a part left empty is not sent.
function readAddress(formData: FormData) {
  const part = (key: string) => formField(formData, key) || undefined;
  return {
    countryCode: formField(formData, 'countryCode'),
    line1: formField(formData, 'line1'),
    line2: part('line2'),
    dependentLocality: part('dependentLocality'),
    city: part('city'),
    region: part('region'),
    postalCode: part('postalCode'),
    isDefault: formData.get('isDefault') === 'on',
  };
}

// Adds one, or edits the one named by `id` — the form carries it when editing.
export async function saveAddressAction(_previous: PartyActionState, formData: FormData): Promise<PartyActionState> {
  const payload = await resolvePayload();
  const route = addressesRoute(vapNextConfig(payload));
  const party = await requireParty(route);

  const address = readAddress(formData);
  // Checked against its country's rules first, so the party sees what to fix on the field it is in
  const check = checkAddress(address);
  if (!check.valid) return { error: check.issues[0].message, field: check.issues[0].part };
  const input = { ...check.address, isDefault: address.isDefault };

  const people = (await vapSdk(payload, { partyId: party.partyId })).people;
  const id = formField(formData, 'id');

  const result = await withPartyErrors(payload, () =>
    (id ? people.updateAddress(id, input) : people.addAddress(input)).then(() => ({ ok: true })),
  );
  revalidatePath(route);
  return result;
}

export async function removeAddressAction(_previous: PartyActionState, formData: FormData): Promise<PartyActionState> {
  const payload = await resolvePayload();
  const route = addressesRoute(vapNextConfig(payload));
  const party = await requireParty(route);

  const id = formField(formData, 'id');
  if (!id) return { error: 'Nothing to remove.' };

  const result = await withPartyErrors(payload, async () =>
    (await vapSdk(payload, { partyId: party.partyId })).people.removeAddress(id).then(() => ({ ok: true })),
  );
  revalidatePath(route);
  return result;
}

// Makes the address the form names (`addressId`) the party's delivery address — the "Deliver to" in a storefront's
// header. A plain form action, so it works with JavaScript off; the page it was pressed on (`returnTo`) and the layout
// revalidate, so every header shows the new address
export async function setDeliveryAddressAction(formData: FormData): Promise<void> {
  const payload = await resolvePayload();
  const returnTo = returnToFrom(formData);
  const party = await requireParty(returnTo);
  const id = formField(formData, 'addressId');
  if (!id) return;

  await withPartyErrors(payload, async () =>
    (await vapSdk(payload, { partyId: party.partyId })).people.setDefaultAddress(id).then(() => ({ ok: true })),
  );
  revalidatePath(localPath(returnTo));
  revalidatePath('/', 'layout');
}

// A path on this storefront, never another site's URL
function localPath(value: string): string {
  return value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

// The party's own name and contact details.
export async function updateProfileAction(_previous: PartyActionState, formData: FormData): Promise<PartyActionState> {
  const payload = await resolvePayload();
  const config = vapNextConfig(payload);
  const route = accountRoute(config);
  const party = await requireParty(route);

  const firstName = formField(formData, 'firstName');
  if (!firstName) return { error: 'Please enter your first name.', field: 'firstName' };

  const lastName = formField(formData, 'lastName');
  const email = formField(formData, 'email');

  const result = await withPartyErrors(payload, async () => {
    const profile = await (await vapSdk(payload, { partyId: party.partyId })).people.updateProfile({
      // Empty means cleared, which is a real choice on an optional field — `null` says that, where `''` would store a
      // blank string that reads as a name of no characters.
      firstName,
      lastName: lastName || null,
      email: email || null,
    });

    // The storefront's own copy of the name, kept in step.
    await payload.update({
      collection: config.collection ?? 'parties',
      id: party.id,
      data: { name: profile.displayName },
    });
    return { ok: true };
  });

  // A header greeting is rendered by the layout on every route, so the whole page is revalidated rather than just this
  // one's data.
  revalidatePath(route);
  return result;
}
