import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsPositive, IsUUID, Max } from 'class-validator';
import {
  CostCategoryValues,
  type CostDistributionMethod,
  CostDistributionMethodValues,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
} from '@/db/schema';

export const ORDER_DELIVERY_COST_CATEGORIES = [CostCategoryValues.FREIGHT, CostCategoryValues.CUSTOMS] as const;
export type OrderDeliveryCostCategory = (typeof ORDER_DELIVERY_COST_CATEGORIES)[number];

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

  @IsIn(ORDER_DELIVERY_COST_CATEGORIES)
  category: OrderDeliveryCostCategory;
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
