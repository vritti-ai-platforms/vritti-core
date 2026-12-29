import {
  SupplierSourcingRuleTermsDto,
  type SupplierSourcingRuleTermsRow,
} from '@domain/supplier-items/dto/entity/supplier-sourcing-rule-terms.dto';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PartyType, SupplierItem } from '@/db/schema';
import type { SupplierDetailRow, SupplierWithParty } from '../../repositories/suppliers.repository';

export class SupplierItemDto {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  supplierItemName: string | null;
  originCountryCode: string | null;
  uomId: string;
  uomSymbol: string;
  // The least the supplier sells per order, in the item's unit
  minOrderQuantity: number | null;
  // Days from order to delivery, which every site follows unless it sets its own
  defaultLeadTimeDays: number | null;
  // Sites where this supplier is the preferred one for the item
  preferredSiteCount: number;

  static from(
    entity: SupplierItem & { preferredSiteCount?: number | null },
    itemName: string | null,
    uomSymbol: string,
  ): SupplierItemDto {
    const dto = new SupplierItemDto();
    dto.id = entity.id;
    dto.inventoryItemId = entity.inventoryItemId;
    dto.inventoryItemName = itemName ?? '';
    dto.supplierItemCode = entity.supplierItemCode ?? null;
    dto.supplierItemName = entity.supplierItemName ?? null;
    dto.originCountryCode = entity.originCountryCode;
    dto.uomId = entity.uomId;
    dto.uomSymbol = uomSymbol;
    dto.minOrderQuantity = entity.minOrderQuantity ?? null;
    dto.defaultLeadTimeDays = entity.defaultLeadTimeDays;
    dto.preferredSiteCount = Number(entity.preferredSiteCount ?? 0);
    return dto;
  }
}

// A supplier item in the organization's table: an item with any price can neither be deleted nor change its unit
export class SupplierItemTableRowDto extends SupplierItemDto {
  priceCount: number;
  pricedPurchasingOrgCount: number;
  canDelete: boolean;

  static from(
    entity: SupplierItem & {
      inventoryItemName: string;
      uomSymbol: string;
      preferredSiteCount: number;
      priceCount: number;
      pricedPurchasingOrgCount: number;
    },
  ): SupplierItemTableRowDto {
    const dto = new SupplierItemTableRowDto();
    Object.assign(dto, SupplierItemDto.from(entity, entity.inventoryItemName, entity.uomSymbol));
    dto.priceCount = entity.priceCount;
    dto.pricedPurchasingOrgCount = entity.pricedPurchasingOrgCount;
    dto.canDelete = entity.priceCount === 0;
    return dto;
  }
}

// An item's supplier link with the session site's terms; site fields are empty outside a site workspace
export class InventoryItemSupplierDto {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  supplierItemCode: string | null;
  supplierItemName: string | null;
  uomId: string;
  uomSymbol: string;
  // Sites the supplier item is set up at
  siteCount: number;
  supplierSourcingRuleId: string | null;
  isPreferred: boolean;
  isBlocked: boolean;
  validFrom: string | null;
  validTo: string | null;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
  orderMultiple: number | null;
  unitPrice: CurrencyAmountDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;

  static from(
    entity: SupplierItem & SupplierSourcingRuleTermsRow & { siteCount: number },
    supplierName: string | null,
    supplierCode: string | null,
    uomSymbol: string,
  ): InventoryItemSupplierDto {
    const dto = new InventoryItemSupplierDto();
    dto.id = entity.id;
    dto.supplierId = entity.supplierId;
    dto.supplierName = supplierName ?? '';
    dto.supplierCode = supplierCode ?? '';
    dto.supplierItemCode = entity.supplierItemCode ?? null;
    dto.supplierItemName = entity.supplierItemName ?? null;
    dto.uomId = entity.uomId;
    dto.uomSymbol = uomSymbol;
    dto.siteCount = entity.siteCount;
    return SupplierSourcingRuleTermsDto.assign(dto, entity);
  }
}

export class SupplierDto {
  id: string;
  partyId: string;
  partyName: string;
  code: string;
  supplyingSiteId: string | null;
  notes: string | null;
  purchasingBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
  isCarrier: boolean;
  isCustomsAgent: boolean;
  isInsurer: boolean;
  createdAt: string;
  updatedAt: string;

  static from(entity: SupplierWithParty): SupplierDto {
    const dto = new SupplierDto();
    dto.id = entity.id;
    dto.partyId = entity.partyId;
    dto.partyName = entity.partyName;
    dto.code = entity.code;
    dto.supplyingSiteId = entity.supplyingSiteId;
    dto.notes = entity.notes ?? null;
    dto.purchasingBlocked = entity.purchasingBlocked;
    dto.postingBlocked = entity.postingBlocked;
    dto.isActive = entity.isActive;
    dto.isCarrier = entity.isCarrier;
    dto.isCustomsAgent = entity.isCustomsAgent;
    dto.isInsurer = entity.isInsurer;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}

export class SupplierDetailDto extends SupplierDto {
  partyType: PartyType;
  partyTaxId: string | null;
  partyTaxIdType: string | null;
  hasSalesTaxRegistration: boolean;
  purchasingOrgCount: number;
  legalEntityCount: number;
  itemCount: number;

  static fromDetail(entity: SupplierDetailRow): SupplierDetailDto {
    const dto = new SupplierDetailDto();
    Object.assign(dto, SupplierDto.from(entity));
    dto.partyType = entity.partyType;
    dto.partyTaxId = entity.partyTaxId ?? null;
    dto.partyTaxIdType = entity.partyTaxIdType ?? null;
    dto.hasSalesTaxRegistration = entity.hasSalesTaxRegistration;
    dto.purchasingOrgCount = entity.purchasingOrgCount;
    dto.legalEntityCount = entity.legalEntityCount;
    dto.itemCount = entity.itemCount;
    return dto;
  }
}
