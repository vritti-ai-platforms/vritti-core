import type { Activity, ActivityEntry } from '@vritti/platform/activity';
import type { PurchaseActivityParamsByAction } from './purchase';
import type { CommerceActivitySubjectType } from './subjects';
import type { UomActivityParamsByAction, UomDimensionActivityParamsByAction } from './uom';

export interface CommerceActivityParamsBySubject {
  PURCHASE: PurchaseActivityParamsByAction;
  UOM: UomActivityParamsByAction;
  UOM_DIMENSION: UomDimensionActivityParamsByAction;
}

export type CommerceActivityEntryOf<TType extends CommerceActivitySubjectType> = ActivityEntry<
  CommerceActivityParamsBySubject[TType]
>;

export type CommerceActivityOf<TType extends CommerceActivitySubjectType> = Activity<
  CommerceActivityParamsBySubject[TType]
>;

export type CommerceActivityParamsByAction = PurchaseActivityParamsByAction &
  UomActivityParamsByAction &
  UomDimensionActivityParamsByAction;

export type CommerceActivity = Activity<CommerceActivityParamsByAction>;
