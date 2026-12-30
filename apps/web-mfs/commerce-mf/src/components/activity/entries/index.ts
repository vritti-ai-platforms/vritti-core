import type { CommerceActivity, CommerceActivityOf, CommerceActivitySubjectType } from '@vritti/commerce-activities';
import type { ActivityEntryLook } from '@vritti/platform-ui';
import { importConsignmentActivityEntry } from './import-consignments';
import { importChargeActivityEntry, importTariffActivityEntry, importValueRuleActivityEntry } from './import-rules';
import { propertyActivityEntry } from './properties';
import { purchaseActivityEntry } from './purchase';
import { taxClassActivityEntry } from './tax-classes';
import { taxGroupActivityEntry } from './tax-groups';
import { uomActivityEntry, uomDimensionActivityEntry } from './uom';

type ActivityEntryMappers = {
  [TType in CommerceActivitySubjectType]: (activity: CommerceActivityOf<TType>) => ActivityEntryLook;
};

export const ACTIVITY_ENTRIES: ActivityEntryMappers = {
  PURCHASE: purchaseActivityEntry,
  UOM: uomActivityEntry,
  UOM_DIMENSION: uomDimensionActivityEntry,
  PROPERTY: propertyActivityEntry,
  IMPORT_CHARGE: importChargeActivityEntry,
  IMPORT_TARIFF: importTariffActivityEntry,
  IMPORT_VALUE_RULE: importValueRuleActivityEntry,
  IMPORT_CONSIGNMENT: importConsignmentActivityEntry,
  TAX_CLASS: taxClassActivityEntry,
  TAX_GROUP: taxGroupActivityEntry,
};

// Shows an activity with its record type's mapper; TypeScript can't tie the type to its mapper, so one cast lives here
export function activityEntryOf<TType extends CommerceActivitySubjectType>(
  type: TType,
  activity: CommerceActivity,
): ActivityEntryLook {
  const mapper = ACTIVITY_ENTRIES[type] as (activity: CommerceActivityOf<TType>) => ActivityEntryLook;
  return mapper(activity as unknown as CommerceActivityOf<TType>);
}

export {
  importConsignmentActivityEntry,
  propertyActivityEntry,
  purchaseActivityEntry,
  taxClassActivityEntry,
  taxGroupActivityEntry,
  uomActivityEntry,
  uomDimensionActivityEntry,
};
