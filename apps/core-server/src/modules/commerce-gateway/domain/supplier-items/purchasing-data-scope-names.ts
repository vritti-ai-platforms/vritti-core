import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type PurchasingDataScope,
  PurchasingDataScopeValues,
  type SupplierItemPurchasingDataRowResponseDto,
} from './dto/response/supplier-item-purchasing-data-row-response.dto';

// The fields of a purchasing data row the gateway names after commerce answers
export type NamedPurchasingDataField =
  | 'leadTimeScopeName'
  | 'minOrderScopeName'
  | 'fallbackLeadTimeScopeName'
  | 'fallbackMinOrderScopeName'
  | 'orderMultipleScopeName'
  | 'fallbackOrderMultipleScopeName';

// The names of the scopes a purchasing data row's values can come from
export type PurchasingDataScopeNames = {
  organizationName: string;
  purchasingOrgName: string;
  siteNames: Map<string, string>;
};

// Names the scope each of a row's values comes from: its site, the purchasing organization or the organization
export function withScopeNames(
  rows: Omit<SupplierItemPurchasingDataRowResponseDto, NamedPurchasingDataField>[],
  names: PurchasingDataScopeNames,
): SupplierItemPurchasingDataRowResponseDto[] {
  const nameOf = (scope: PurchasingDataScope, siteId: string): string => {
    if (scope === PurchasingDataScopeValues.PURCHASING_ORG) return names.purchasingOrgName;
    if (scope === PurchasingDataScopeValues.ORG) return names.organizationName;
    const siteName = names.siteNames.get(siteId);
    if (siteName === undefined) throw new NotFoundException(`Site ${siteId} was not found.`);
    return siteName;
  };
  return rows.map((row) => ({
    ...row,
    leadTimeScopeName: nameOf(row.leadTimeScope, row.siteId),
    minOrderScopeName: nameOf(row.minOrderScope, row.siteId),
    fallbackLeadTimeScopeName: nameOf(row.fallbackLeadTimeScope, row.siteId),
    fallbackMinOrderScopeName: nameOf(row.fallbackMinOrderScope, row.siteId),
    orderMultipleScopeName: nameOf(row.orderMultipleScope, row.siteId),
    fallbackOrderMultipleScopeName: nameOf(row.fallbackOrderMultipleScope, row.siteId),
  }));
}
