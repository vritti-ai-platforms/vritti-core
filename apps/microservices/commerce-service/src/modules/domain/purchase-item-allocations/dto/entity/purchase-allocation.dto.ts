import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { LinePriceSource } from '@/db/schema';
import { ContentPriceViewDto } from '../../../uom-conversions/dto/entity/content-price-view.dto';
import type { PurchaseAllocationRow } from '../../repositories/purchase-item-allocations.repository';

export const PurchaseAllocationStateValues = {
  NOT_RELEASED: 'NOT_RELEASED',
  READY: 'READY',
  ON_DRAFT: 'ON_DRAFT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  ORDERED: 'ORDERED',
  RECEIVED: 'RECEIVED',
  INVOICED: 'INVOICED',
} as const;

export type PurchaseAllocationState =
  (typeof PurchaseAllocationStateValues)[keyof typeof PurchaseAllocationStateValues];

export class PurchaseAllocationDto {
  id: string;
  purchaseItemId: string;
  supplierId: string;
  supplierName: string;
  supplyingSiteId: string | null;
  inventoryItemName: string;
  supplierQuotationItemId: string | null;
  quotationNumber: string | null;
  soldUomIds: string[];
  uomId: string;
  uomSymbol: string;
  uomQty: number;
  primaryUomQty: number;
  unitPrice: CurrencyAmountDto;
  // What the price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  isPriced: boolean;
  // Where the price came from; null while unpriced
  priceSource: LinePriceSource | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;
  freePrimaryQty: number;
  orderDate: string | null;
  releasedAt: string | null;
  state: PurchaseAllocationState;
  poNumbers: string[];
  openToOrderPrimaryQty: number;
  onDraftPrimaryQty: number;
  orderedPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;

  // Shapes an allocation with where it stands; a direct purchase that leaves its price to the invoice shows a zero price,
  // not priced
  static from(row: PurchaseAllocationRow): PurchaseAllocationDto {
    const dto = new PurchaseAllocationDto();
    dto.id = row.id;
    dto.purchaseItemId = row.purchaseItemId;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName;
    dto.supplyingSiteId = row.supplyingSiteId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.supplierQuotationItemId = row.supplierQuotationItemId;
    dto.quotationNumber = row.quotationNumber;
    dto.soldUomIds = row.soldUomIds ?? [];
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.uomQty = row.uomQty;
    dto.primaryUomQty = row.primaryUomQty;
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice ?? 0n, row.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(row, row.currencyCode);
    dto.isPriced = row.unitPrice !== null;
    dto.priceSource = row.priceSource;
    dto.schemeBuyQty = row.schemeBuyQty;
    dto.schemeFreeQty = row.schemeFreeQty;
    dto.hasScheme = row.hasScheme;
    dto.freePrimaryQty = row.freePrimaryQty;
    dto.orderDate = row.orderDate;
    dto.releasedAt = row.releasedAt?.toISOString() ?? null;
    dto.state = PurchaseAllocationDto.stateOf(row);
    dto.poNumbers = row.progress.poNumbers;
    dto.openToOrderPrimaryQty = row.receivingClosed ? 0 : PurchaseAllocationDto.openToOrderOf(row).toNumber();
    dto.onDraftPrimaryQty = new Decimal(row.progress.drafted).plus(row.progress.awaitingApproval).toNumber();
    dto.orderedPrimaryQty = Number(row.progress.ordered);
    dto.receivedPrimaryQty = Number(row.progress.received);
    dto.invoicedPrimaryQty = Number(row.progress.invoiced);
    return dto;
  }

  // Works out the earliest stage an allocation still has quantity in: not released, ready to put on a PO, on a draft, on a
  // PO waiting for approval, ordered and not received, received and not invoiced, otherwise invoiced
  static stateOf(
    row: Pick<PurchaseAllocationRow, 'releasedAt' | 'receivingClosed' | 'primaryUomQty' | 'progress'>,
  ): PurchaseAllocationState {
    const { progress } = row;
    if (row.releasedAt === null) return PurchaseAllocationStateValues.NOT_RELEASED;
    if (!row.receivingClosed && PurchaseAllocationDto.openToOrderOf(row).gt(0)) {
      return PurchaseAllocationStateValues.READY;
    }
    if (new Decimal(progress.drafted).gt(0)) return PurchaseAllocationStateValues.ON_DRAFT;
    if (new Decimal(progress.awaitingApproval).gt(0)) return PurchaseAllocationStateValues.PENDING_APPROVAL;
    if (new Decimal(progress.ordered).gt(progress.received)) return PurchaseAllocationStateValues.ORDERED;
    if (new Decimal(progress.received).gt(progress.invoiced)) return PurchaseAllocationStateValues.RECEIVED;
    if (new Decimal(progress.invoiced).gt(0)) return PurchaseAllocationStateValues.INVOICED;
    return new Decimal(progress.received).gt(0)
      ? PurchaseAllocationStateValues.RECEIVED
      : PurchaseAllocationStateValues.ORDERED;
  }

  // Returns what of an allocation is still to put on a PO in primary units, never below zero
  private static openToOrderOf(row: Pick<PurchaseAllocationRow, 'primaryUomQty' | 'progress'>): Decimal {
    return Decimal.max(0, new Decimal(row.primaryUomQty).minus(row.progress.scheduled));
  }
}
