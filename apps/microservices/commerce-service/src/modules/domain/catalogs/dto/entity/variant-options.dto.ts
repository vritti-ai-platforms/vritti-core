import Decimal from '@vritti/api-sdk/decimal';
import type { PropertyType, VariantProperty, VariantPropertyValue } from '@/db/schema';
import type { StorefrontListingDto } from './storefront-listing.dto';

// One value a product comes in, and the sibling that has it while holding every other option where it is
export class StorefrontVariantOptionValueDto {
  value: VariantPropertyValue;
  selected: boolean;
  variantCode: string | null;
}

// One property a product's variants are made from, with the values on sale
export class StorefrontVariantOptionDto {
  code: string;
  name: string;
  type: PropertyType;
  sortOrder: number;
  values: StorefrontVariantOptionValueDto[];
}

export class CatalogListingDetailDto {
  listing: StorefrontListingDto;
  variantOptions: StorefrontVariantOptionDto[];
}

export interface VariantSibling {
  offeringVariantId: string;
  code: string;
  properties: VariantProperty[];
}

// Turns the variants of one offering that are on sale into the options a product page switches on
export function buildVariantOptions(
  siblings: VariantSibling[],
  currentVariantId: string,
): StorefrontVariantOptionDto[] {
  const held = siblings.map((sibling) => ({
    id: sibling.offeringVariantId,
    code: sibling.code,
    options: sibling.properties.filter((property) => property.isVariant),
    keys: new Map(
      sibling.properties
        .filter((property) => property.isVariant)
        .flatMap((property) => property.values.map((value): [string, string] => [property.code, value.key])),
    ),
  }));
  const current = held.find((sibling) => sibling.id === currentVariantId);
  if (!current) return [];

  const options = new Map<string, { option: VariantProperty; values: Map<string, VariantPropertyValue> }>();
  for (const sibling of held) {
    for (const property of sibling.options) {
      let entry = options.get(property.code);
      if (!entry) {
        entry = { option: property, values: new Map() };
        options.set(property.code, entry);
      }
      for (const value of property.values) if (!entry.values.has(value.key)) entry.values.set(value.key, value);
    }
  }

  return [...options.values()]
    .sort((a, b) => a.option.sortOrder - b.option.sortOrder || a.option.code.localeCompare(b.option.code))
    .map(({ option, values }) => ({
      code: option.code,
      name: option.name,
      type: option.type,
      sortOrder: option.sortOrder,
      values: [...values.values()].sort(byValue).map((value) => {
        const target = held.find(
          (sibling) =>
            sibling.keys.get(option.code) === value.key &&
            [...current.keys].every(([code, key]) => code === option.code || sibling.keys.get(code) === key),
        );
        return {
          value,
          selected: current.keys.get(option.code) === value.key,
          variantCode: target ? target.code : null,
        };
      }),
    }));
}

// A list's values in the list's order; numbers smallest first; dates earliest first
function byValue(a: VariantPropertyValue, b: VariantPropertyValue): number {
  if (a.sortOrder !== undefined && b.sortOrder !== undefined && a.sortOrder !== b.sortOrder) {
    return a.sortOrder - b.sortOrder;
  }
  if (a.baseNumber !== undefined && b.baseNumber !== undefined)
    return new Decimal(a.baseNumber).comparedTo(b.baseNumber);
  if (a.date !== undefined && b.date !== undefined) return a.date.localeCompare(b.date);
  return a.label.localeCompare(b.label);
}
