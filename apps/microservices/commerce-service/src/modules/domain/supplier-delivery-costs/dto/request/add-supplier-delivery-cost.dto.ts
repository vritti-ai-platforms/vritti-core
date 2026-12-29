import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { BILLED_COST_CATEGORIES, type BilledCostCategory } from '@/db/schema';
import { DeliveryCostRuleDto } from './delivery-cost-rule.dto';

export class AddSupplierDeliveryCostDto extends DeliveryCostRuleDto {
  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @IsUUID('7')
  supplierItemId?: string | null;

  @IsIn(BILLED_COST_CATEGORIES)
  category: BilledCostCategory;

  @IsCurrencyCode()
  currencyCode: string;

  @IsDateString()
  validFrom: string;

  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}
