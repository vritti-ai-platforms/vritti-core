import type { QueryClient } from '@tanstack/react-query';
import { type CommerceActivitySubjectType, isCommerceActivitySubjectType } from '@vritti/commerce-activities';
import { invalidateWrites, type Table, Tables } from './invalidation';

// The tables a change to a record of each type can write
const TABLES_OF: Record<CommerceActivitySubjectType, Table[]> = {
  PURCHASE: [Tables.purchases],
  // A measure shows how many of its units are on
  UOM: [Tables.uom, Tables.uomMeasures],
  UOM_MEASURE: [Tables.uomMeasures],
  PROPERTY: [Tables.properties],
  IMPORT_CHARGE: [Tables.importRules],
  IMPORT_TARIFF: [Tables.importRules],
  IMPORT_VALUE_RULE: [Tables.importRules],
  IMPORT_CONSIGNMENT: [Tables.importConsignments],
  TAX_CLASS: [Tables.taxClasses],
  TAX_GROUP: [Tables.taxGroups],
};

// Exposed to the host, which hears what others changed: what is on screen and shows such records is read again, and the
// rest when it is next opened
export function readChangedRecords(queryClient: QueryClient, types: string[]): void {
  invalidateWrites(
    queryClient,
    types.filter(isCommerceActivitySubjectType).flatMap((type) => TABLES_OF[type]),
  );
}
