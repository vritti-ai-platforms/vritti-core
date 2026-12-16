import {
  PurchaseAllocationDto,
  type PurchaseAllocationState,
  PurchaseAllocationStateValues,
} from '@domain/purchase-item-allocations/dto/entity/purchase-allocation.dto';
import type { PurchaseItemListRow } from '@domain/purchase-items/repositories/purchase-items.repository';
import type { DisplayUomQuantityDto } from '@domain/uom-conversions/dto/entity/display-uom-quantity.dto';
import Decimal from '@vritti/api-sdk/decimal';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PurchaseType, ReplenishmentMethod, SiteStockLocation, StockStatus } from '@/db/schema';
import type { SiteStockDisplayDto } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';

export const PurchaseItemListStateValues = {
  NOT_ALLOCATED: 'NOT_ALLOCATED',
  ...PurchaseAllocationStateValues,
} as const;

export type PurchaseItemListState = (typeof PurchaseItemListStateValues)[keyof typeof PurchaseItemListStateValues];

export const PURCHASE_ITEM_LIST_QUANTITY_KEYS = [
  'itemPrimaryQty',
  'allocatedPrimaryQty',
  'openToOrderPrimaryQty',
  'onDraftPrimaryQty',
  'orderedPrimaryQty',
  'inTransitPrimaryQty',
  'receivedPrimaryQty',
  'invoicedPrimaryQty',
] as const;

export type PurchaseItemListQuantityKey = (typeof PURCHASE_ITEM_LIST_QUANTITY_KEYS)[number];

export type PurchaseItemListQuantities = Record<PurchaseItemListQuantityKey, number>;

export type PurchaseItemListDisplayDto = Record<PurchaseItemListQuantityKey, DisplayUomQuantityDto | null>;

export class PurchaseItemListStockDto {
  stockStatus: StockStatus | null;
  replenishment: ReplenishmentMethod | null;
  onHand: number;
  stockValue: CurrencyAmountDto;
  reorderPoint: number | null;
  safetyStock: number | null;
  maxStock: number | null;
  locations: SiteStockLocation[];
  inTransit: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  incomingTransferPrimaryQty: number;
  committedPrimaryQty: number;
  display: SiteStockDisplayDto;
}

export class PurchaseItemListRowDto {
  id: string;
  purchaseItemId: string;
  allocationId: string | null;
  purchaseId: string;
  purchaseNumber: string;
  siteId: string;
  purchasingGroupId: string;
  isCallersGroup: boolean;
  neededBy: string | null;
  defaultOrderDate: string | null;
  orderDate: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemCode: string;
  categoryName: string;
  uomSymbol: string;
  supplierId: string | null;
  supplierName: string | null;
  purchaseType: PurchaseType | null;
  currencyCode: string | null;
  state: PurchaseItemListState;
  poNumbers: string[];
  transferNumbers: string[];
  released: boolean;
  fullyAllocated: boolean;
  itemPrimaryQty: number;
  allocatedPrimaryQty: number;
  openToOrderPrimaryQty: number;
  onDraftPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  display: PurchaseItemListDisplayDto;
  stock: PurchaseItemListStockDto;

  // Shapes a row of the item list with where its allocation stands, its quantities also in the item's display unit and
  // the item's stock at the purchase's site
  static from(
    row: PurchaseItemListRow,
    quantities: PurchaseItemListQuantities,
    display: PurchaseItemListDisplayDto,
    stock: PurchaseItemListStockDto,
  ): PurchaseItemListRowDto {
    const dto = new PurchaseItemListRowDto();
    dto.id = row.allocationId ?? row.purchaseItemId;
    dto.purchaseItemId = row.purchaseItemId;
    dto.allocationId = row.allocationId;
    dto.purchaseId = row.purchaseId;
    dto.purchaseNumber = row.purchaseNumber;
    dto.siteId = row.siteId;
    dto.purchasingGroupId = row.purchasingGroupId;
    dto.isCallersGroup = row.isCallersGroup;
    dto.neededBy = row.neededBy;
    dto.defaultOrderDate = row.defaultOrderDate;
    dto.orderDate = row.orderDate;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.inventoryItemCode = row.inventoryItemCode;
    dto.categoryName = row.categoryName;
    dto.uomSymbol = row.primaryUomSymbol;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName;
    dto.purchaseType = row.purchaseType;
    dto.currencyCode = row.currencyCode;
    dto.state = PurchaseItemListRowDto.stateOf(row);
    dto.poNumbers = row.poNumbers;
    dto.transferNumbers = row.transferNumbers;
    dto.released = row.releasedAt !== null;
    dto.fullyAllocated = new Decimal(row.itemAllocatedPrimaryQty).gte(row.itemPrimaryQty);
    Object.assign(dto, quantities);
    dto.display = display;
    dto.stock = stock;
    return dto;
  }

  // Returns a row's quantities in primary units: the item's, the allocation's and how far it got, with what is still to
  // put on a PO (none once the purchase stopped receiving)
  static quantitiesOf(row: PurchaseItemListRow): PurchaseItemListQuantities {
    const allocated = new Decimal(row.allocatedPrimaryQty ?? 0);
    return {
      itemPrimaryQty: row.itemPrimaryQty,
      allocatedPrimaryQty: allocated.toNumber(),
      openToOrderPrimaryQty: row.receivingClosed
        ? 0
        : Decimal.max(0, allocated.minus(row.scheduledPrimaryQty)).toNumber(),
      onDraftPrimaryQty: new Decimal(row.draftedPrimaryQty).plus(row.awaitingApprovalPrimaryQty).toNumber(),
      orderedPrimaryQty: row.orderedPrimaryQty,
      inTransitPrimaryQty: row.inTransitPrimaryQty,
      receivedPrimaryQty: row.receivedPrimaryQty,
      invoicedPrimaryQty: row.invoicedPrimaryQty,
    };
  }

  // Works out where a row stands: not allocated without an allocation, otherwise its allocation's state
  private static stateOf(row: PurchaseItemListRow): PurchaseItemListState | PurchaseAllocationState {
    if (row.allocationId === null || row.allocatedPrimaryQty === null) return PurchaseItemListStateValues.NOT_ALLOCATED;
    return PurchaseAllocationDto.stateOf({
      releasedAt: row.releasedAt,
      receivingClosed: row.receivingClosed,
      primaryUomQty: row.allocatedPrimaryQty,
      progress: {
        scheduled: row.scheduledPrimaryQty,
        drafted: row.draftedPrimaryQty,
        awaitingApproval: row.awaitingApprovalPrimaryQty,
        ordered: row.orderedPrimaryQty,
        received: row.receivedPrimaryQty,
        invoiced: row.invoicedPrimaryQty,
        poNumbers: row.poNumbers,
        transferNumbers: row.transferNumbers,
      },
    });
  }
}
