import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { CostCategoryValues } from '@/db/schema';
import { DeliveryCostRuleDto } from './delivery-cost-rule.dto';

export const DELIVERY_COST_CATEGORIES = [CostCategoryValues.FREIGHT, CostCategoryValues.CUSTOMS] as const;
export type DeliveryCostCategory = (typeof DELIVERY_COST_CATEGORIES)[number];

export class AddSupplierDeliveryCostDto extends DeliveryCostRuleDto {
  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @IsUUID('7')
  supplierItemId?: string | null;

  @IsIn(DELIVERY_COST_CATEGORIES)
  category: DeliveryCostCategory;

  @IsCurrencyCode()
  currencyCode: string;

  @IsDateString()
  validFrom: string;

  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}
