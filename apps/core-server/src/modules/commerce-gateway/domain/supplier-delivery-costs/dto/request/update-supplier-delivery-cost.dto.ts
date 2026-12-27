import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';
import { DeliveryCostRuleDto } from './delivery-cost-rule.dto';

export class UpdateSupplierDeliveryCostDto extends DeliveryCostRuleDto {
  @ApiPropertyOptional({
    description: 'The last day the cost applies (ISO date); null makes it open-ended',
    nullable: true,
  })
  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}
