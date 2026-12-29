import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type BilledCostCategory,
  type CostDistributionMethod,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  type DeliveryCostScale,
  isPerUnitDeliveryCost,
} from '@/db/schema';

// One break of a delivery cost as it is shown: from a quantity of its unit or a goods value, the amount or percentage
// it charges instead
export class DeliveryCostScaleViewDto {
  fromQuantity: number | null;
  fromValue: CurrencyAmountDto | null;
  amount: CurrencyAmountDto | null;
  percent: number | null;

  static from(
    scale: DeliveryCostScale,
    calculation: DeliveryCostCalculation,
    currencyCode: string,
  ): DeliveryCostScaleViewDto {
    const dto = new DeliveryCostScaleViewDto();
    const perQuantity = isPerUnitDeliveryCost(calculation);
    const percent = calculation === DeliveryCostCalculationValues.PERCENT;
    dto.fromQuantity = perQuantity ? Number(scale.from) : null;
    dto.fromValue = perQuantity ? null : CurrencyAmountDto.from(BigInt(scale.from), currencyCode);
    dto.amount = percent ? null : CurrencyAmountDto.from(BigInt(scale.rate), currencyCode);
    dto.percent = percent ? Number(scale.rate) : null;
    return dto;
  }
}

export interface SupplierDeliveryCostView {
  id: string;
  supplierId: string;
  supplierItemId: string | null;
  itemName: string | null;
  itemUomSymbol: string | null;
  category: BilledCostCategory;
  calculation: DeliveryCostCalculation;
  wholeOrder: boolean;
  distribution: CostDistributionMethod | null;
  amount: bigint | null;
  percent: number | null;
  uomId: string | null;
  uomSymbol: string | null;
  currencyCode: string;
  payeeSupplierId: string | null;
  payeeSupplierName: string | null;
  validFrom: string;
  validTo: string | null;
  scales: DeliveryCostScale[];
  isInForce: boolean;
}

export class SupplierDeliveryCostDto {
  id: string;
  supplierId: string;
  supplierItemId: string | null;
  itemName: string | null;
  itemUomSymbol: string | null;
  category: BilledCostCategory;
  calculation: DeliveryCostCalculation;
  wholeOrder: boolean;
  distribution: CostDistributionMethod | null;
  amount: CurrencyAmountDto | null;
  percent: number | null;
  uomId: string | null;
  uomSymbol: string | null;
  currencyCode: string;
  payeeSupplierId: string | null;
  payeeSupplierName: string | null;
  validFrom: string;
  validTo: string | null;
  scales: DeliveryCostScaleViewDto[];
  isInForce: boolean;

  static from(row: SupplierDeliveryCostView): SupplierDeliveryCostDto {
    const dto = new SupplierDeliveryCostDto();
    dto.id = row.id;
    dto.supplierId = row.supplierId;
    dto.supplierItemId = row.supplierItemId;
    dto.itemName = row.itemName;
    dto.itemUomSymbol = row.itemUomSymbol;
    dto.category = row.category;
    dto.calculation = row.calculation;
    dto.wholeOrder = row.wholeOrder;
    dto.distribution = row.distribution;
    dto.amount = row.amount === null ? null : CurrencyAmountDto.from(row.amount, row.currencyCode);
    dto.percent = row.percent;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.currencyCode = row.currencyCode;
    dto.payeeSupplierId = row.payeeSupplierId;
    dto.payeeSupplierName = row.payeeSupplierName;
    dto.validFrom = row.validFrom;
    dto.validTo = row.validTo;
    dto.scales = row.scales.map((scale) => DeliveryCostScaleViewDto.from(scale, row.calculation, row.currencyCode));
    dto.isInForce = row.isInForce;
    return dto;
  }
}
