import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { CostCategory, CostDistributionMethod, DeliveryCostCalculation } from '@/db/schema';
import type {
  DeliveryCostReceiptView,
  DeliveryCostShareView,
  DeliveryCostView,
} from '../../repositories/purchase-order-delivery-costs.repository';

// What one line takes of a delivery cost; a cost charged per quantity counts the line in its unit, and takes nothing
// of a line whose item can't be counted in it
export class DeliveryCostLineShareDto {
  purchaseOrderItemId: string;
  itemName: string;
  basisQuantity: number | null;
  value: CurrencyAmountDto;

  static from(share: DeliveryCostShareView, currencyCode: string): DeliveryCostLineShareDto {
    const dto = new DeliveryCostLineShareDto();
    dto.purchaseOrderItemId = share.purchaseOrderItemId;
    dto.itemName = share.itemName;
    dto.basisQuantity = share.basisQuantity === null ? null : Number(share.basisQuantity);
    dto.value = CurrencyAmountDto.from(share.value, currencyCode);
    return dto;
  }
}

// What a goods receipt took of a delivery cost: owed to who is paid until an invoice settles it
export class DeliveryCostReceiptDto {
  id: string;
  grNumber: string;
  itemName: string;
  payeeSupplierId: string;
  payeeSupplierName: string;
  value: CurrencyAmountDto;
  invoicedValue: CurrencyAmountDto;

  static from(receipt: DeliveryCostReceiptView, currencyCode: string): DeliveryCostReceiptDto {
    const dto = new DeliveryCostReceiptDto();
    dto.id = receipt.id;
    dto.grNumber = receipt.grNumber;
    dto.itemName = receipt.itemName;
    dto.payeeSupplierId = receipt.payeeSupplierId;
    dto.payeeSupplierName = receipt.payeeSupplierName;
    dto.value = CurrencyAmountDto.from(receipt.value, currencyCode);
    dto.invoicedValue = CurrencyAmountDto.from(DeliveryCostReceiptDto.settledOf(receipt), currencyCode);
    return dto;
  }

  // The part of what a receipt took that invoices have settled: in proportion to the quantity they covered
  static settledOf(receipt: Pick<DeliveryCostReceiptView, 'value' | 'quantity' | 'clearedQuantity'>): bigint {
    return BigInt(
      new Decimal(receipt.value.toString())
        .times(receipt.clearedQuantity)
        .dividedBy(receipt.quantity)
        .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
        .toFixed(0),
    );
  }
}

export class PurchaseOrderDeliveryCostDto {
  id: string;
  // The line the cost is for; null when it is for every line that has none of its own
  purchaseOrderItemId: string | null;
  itemName: string | null;
  category: CostCategory;
  calculation: DeliveryCostCalculation;
  wholeOrder: boolean;
  distribution: CostDistributionMethod | null;
  amount: CurrencyAmountDto | null;
  percent: number | null;
  uomId: string | null;
  uomSymbol: string | null;
  payeeSupplierId: string;
  payeeSupplierName: string;
  // The currency its amount is in while the order has no rate from it: it charges nothing until one is set
  pendingRateCurrencyCode: string | null;
  // Whether it came from the supplier's terms, and whether it was changed on the order since
  fromSupplierTerms: boolean;
  isChanged: boolean;
  value: CurrencyAmountDto;
  receivedValue: CurrencyAmountDto;
  invoicedValue: CurrencyAmountDto;
  lines: DeliveryCostLineShareDto[];
  receipts: DeliveryCostReceiptDto[];

  static from(
    cost: DeliveryCostView,
    shares: DeliveryCostShareView[],
    receipts: DeliveryCostReceiptView[],
    currencyCode: string,
  ): PurchaseOrderDeliveryCostDto {
    const dto = new PurchaseOrderDeliveryCostDto();
    dto.id = cost.id;
    dto.purchaseOrderItemId = cost.purchaseOrderItemId;
    dto.itemName = cost.itemName;
    dto.category = cost.category;
    dto.calculation = cost.calculation;
    dto.wholeOrder = cost.wholeOrder;
    dto.distribution = cost.distribution;
    dto.amount =
      cost.amount === null
        ? null
        : CurrencyAmountDto.from(
            cost.amount,
            cost.amountCurrencyCode === null ? currencyCode : cost.amountCurrencyCode,
          );
    dto.pendingRateCurrencyCode = cost.isRatePending ? cost.amountCurrencyCode : null;
    dto.percent = cost.percent;
    dto.uomId = cost.uomId;
    dto.uomSymbol = cost.uomSymbol;
    dto.payeeSupplierId = cost.payeeSupplierId;
    dto.payeeSupplierName = cost.payeeSupplierName;
    dto.fromSupplierTerms = cost.supplierDeliveryCostId !== null;
    dto.isChanged = cost.isChanged;
    dto.value = CurrencyAmountDto.from(cost.value, currencyCode);
    dto.receivedValue = CurrencyAmountDto.from(
      receipts.reduce((total, receipt) => total + receipt.value, 0n),
      currencyCode,
    );
    dto.invoicedValue = CurrencyAmountDto.from(
      receipts.reduce((total, receipt) => total + DeliveryCostReceiptDto.settledOf(receipt), 0n),
      currencyCode,
    );
    dto.lines = shares.map((share) => DeliveryCostLineShareDto.from(share, currencyCode));
    dto.receipts = receipts.map((receipt) => DeliveryCostReceiptDto.from(receipt, currencyCode));
    return dto;
  }
}

// An order's goods, its freight and customs apart from them, and all three together
export class PurchaseOrderDeliveryCostsDto {
  goodsAmount: CurrencyAmountDto;
  freightAmount: CurrencyAmountDto;
  customsAmount: CurrencyAmountDto;
  totalAmount: CurrencyAmountDto;
  costs: PurchaseOrderDeliveryCostDto[];
}
