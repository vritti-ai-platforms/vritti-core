import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { DeliveryCostRuleDto } from './delivery-cost-rule.dto';

// Changes how a delivery cost is charged and when it ends; what it is for, its currency and its start stay
export class UpdateSupplierDeliveryCostDto extends DeliveryCostRuleDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}
