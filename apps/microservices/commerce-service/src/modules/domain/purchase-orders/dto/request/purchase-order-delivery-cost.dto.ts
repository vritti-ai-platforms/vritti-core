import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsPositive, IsUUID, Max } from 'class-validator';
import {
  BILLED_COST_CATEGORIES,
  type BilledCostCategory,
  type CostDistributionMethod,
  CostDistributionMethodValues,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
} from '@/db/schema';

// How a delivery cost on an order is charged and who is paid it
export class PurchaseOrderDeliveryCostRuleDto {
  @IsUUID('7')
  purchaseOrderId: string;

  @IsIn(Object.values(DeliveryCostCalculationValues))
  calculation: DeliveryCostCalculation;

  @IsOptional()
  @IsBoolean()
  wholeOrder?: boolean;

  @IsOptional()
  @IsIn(Object.values(CostDistributionMethodValues))
  distribution?: CostDistributionMethod;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  percent?: number;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @IsOptional()
  @IsUUID('7')
  payeeSupplierId?: string;
}

export class AddPurchaseOrderDeliveryCostDto extends PurchaseOrderDeliveryCostRuleDto {
  @IsOptional()
  @IsUUID('7')
  purchaseOrderItemId?: string | null;

  @IsIn(BILLED_COST_CATEGORIES)
  category: BilledCostCategory;
}

export class UpdatePurchaseOrderDeliveryCostDto extends PurchaseOrderDeliveryCostRuleDto {
  @IsUUID('7')
  id: string;
}

export class RemovePurchaseOrderDeliveryCostDto {
  @IsUUID('7')
  purchaseOrderId: string;

  @IsUUID('7')
  id: string;
}

export class SetDeliveryCostReceiptPayeeDto {
  @IsUUID('7')
  purchaseOrderId: string;

  @IsUUID('7')
  receiptId: string;

  @IsUUID('7')
  payeeSupplierId: string;
}
