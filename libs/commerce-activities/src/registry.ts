import type { Activity, ActivityEntry } from '@vritti/platform/activity';
import type { ImportConsignmentActivityParamsByAction } from './import-consignments';
import type {
  ImportChargeActivityParamsByAction,
  ImportTariffActivityParamsByAction,
  ImportValueRuleActivityParamsByAction,
} from './import-rules';
import type { PropertyActivityParamsByAction } from './properties';
import type { PurchaseActivityParamsByAction } from './purchase';
import type { CommerceActivitySubjectType } from './subjects';
import type { TaxClassActivityParamsByAction } from './tax-classes';
import type { TaxGroupActivityParamsByAction } from './tax-groups';
import type { UomActivityParamsByAction, UomMeasureActivityParamsByAction } from './uom';

export interface CommerceActivityParamsBySubject {
  PURCHASE: PurchaseActivityParamsByAction;
  UOM: UomActivityParamsByAction;
  UOM_MEASURE: UomMeasureActivityParamsByAction;
  PROPERTY: PropertyActivityParamsByAction;
  IMPORT_CHARGE: ImportChargeActivityParamsByAction;
  IMPORT_TARIFF: ImportTariffActivityParamsByAction;
  IMPORT_VALUE_RULE: ImportValueRuleActivityParamsByAction;
  IMPORT_CONSIGNMENT: ImportConsignmentActivityParamsByAction;
  TAX_CLASS: TaxClassActivityParamsByAction;
  TAX_GROUP: TaxGroupActivityParamsByAction;
}

export type CommerceActivityEntryOf<TType extends CommerceActivitySubjectType> = ActivityEntry<
  CommerceActivityParamsBySubject[TType]
>;

export type CommerceActivityOf<TType extends CommerceActivitySubjectType> = Activity<
  CommerceActivityParamsBySubject[TType]
>;

export type CommerceActivityParamsByAction = PurchaseActivityParamsByAction &
  UomActivityParamsByAction &
  UomMeasureActivityParamsByAction &
  PropertyActivityParamsByAction &
  ImportChargeActivityParamsByAction &
  ImportTariffActivityParamsByAction &
  ImportValueRuleActivityParamsByAction &
  ImportConsignmentActivityParamsByAction &
  TaxClassActivityParamsByAction &
  TaxGroupActivityParamsByAction;

export type CommerceActivity = Activity<CommerceActivityParamsByAction>;
