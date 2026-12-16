# Address Standard

Every postal address — party addresses, sites, document snapshots, shipments — is one shape, stored, checked and
shown the same way. The rules come from `@vritti/country-rules/address` (the country's required parts, region list,
postal code format and line order); apps reach it through re-exports, never install it directly:

| Layer | Import |
|---|---|
| Server (types, `checkAddress`, `addressText`, `AddressDto`, `requireAddress`) | `@vritti/api-sdk/address` |
| Web (types, `checkAddress`, `addressText`, `addressFormat`) | `@vritti/quantum-ui/address` |
| Web form field | `AddressField` from `@vritti/quantum-ui/AddressField`, `zodAddressField` from `@vritti/quantum-ui/zod` |

## Shape

```ts
interface Address {
  countryCode: string;        // ISO 3166-1 alpha-2, upper case
  line1: string;              // street and number
  line2?: string;
  dependentLocality?: string; // the area within a city where the country uses one
  city?: string;
  region?: string;            // the value of the country's region list (e.g. "Telangana"), never a code or free text
  postalCode?: string;
}
```

- Contact details (name, phone, email) are **not** address parts — they sit beside it
  (`{ name, phone, address }`, a site's `metadata.phone`).
- No `state` / `pincode` / `zip` / `country` (name) keys, no flat `address` string.

## Storage

- One `jsonb` column named for its role, typed `$type<Address>()`: `address`, `order_address`, `shipment_address`,
  `seller_address` / `buyer_address`, `sender_address` / `receiver_address`.
- A required address is `.notNull()` with `check('<table>_<column>_chk', sql\`${table.col} ?& array['countryCode', 'line1']\`)`.
- Where rows are searched or filtered by a part, add **generated** columns read with `addressPart()`
  (`party_addresses` has `country_code`, `region`, `city`, `postal_code`) — never a second writable copy.
- A document keeps its own snapshot of the address at the time (PO order address, invoice seller/buyer, transfer
  issue sender/receiver); it never joins back to the live party address.

## Writes are checked

- Server DTOs take `AddressDto` (`@ValidateNested()` + `@Type(() => AddressDto)`), and the service stores
  `requireAddress(input, '<field path>')` — the tidied address (trimmed, region as listed, postal code formatted) or a
  400 with each issue on its part (`address.postalCode`, `deliveryAddress.address.region`).
- Extra rules (the site's address in its legal entity's country, the parts a courier needs) are checked after
  `requireAddress`, each on its field.
- Forms use `<AddressField name="…" />` with `zodAddressField()` (`{ optional: true }` when an empty address means none);
  `countryCode` fixes the country when something else decides it (a site's legal entity). The form type is
  `useForm<z.input<…>, unknown, z.output<…>>`.

## Display

- Web: `DetailField type="address"`, `AddressCell`, or `fmt.address(value, { singleLine? })` — see `value-formatting.md`.
- Server text (emails, PDFs, delivery notes): `addressText(address, { singleLine? })`.
- A picker label in SQL: `partyAddressLine()`.
- Never join parts by hand (`${city}, ${state} ${pin}`) or keep a `formatXAddress` helper.

## Bad data is listed, not guessed

A data migration moves old addresses into the shape **as typed** (keys mapped, text kept) and only where the street
and country are present. Rows that fail `checkAddress` afterwards (a region that isn't the country's, a postal code
from another region) are listed for the user to fix — never corrected by guessing.
