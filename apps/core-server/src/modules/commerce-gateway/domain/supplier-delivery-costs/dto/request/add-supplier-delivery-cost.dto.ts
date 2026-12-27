import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type DeliveryCostCategory, DeliveryCostCategoryValues } from '../../delivery-cost-values';
import { DeliveryCostRuleDto } from './delivery-cost-rule.dto';

export class AddSupplierDeliveryCostDto extends DeliveryCostRuleDto {
  @ApiPropertyOptional({
    description: "One of the supplier's items the cost is for; without it the cost is for everything ordered from it",
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  supplierItemId?: string | null;

  @ApiProperty({ description: 'What the cost is for', enum: Object.values(DeliveryCostCategoryValues) })
  @IsIn(Object.values(DeliveryCostCategoryValues))
  category: DeliveryCostCategory;

  @ApiProperty({ description: 'The order currency the cost applies to', example: 'INR' })
  @IsCurrencyCode()
  currencyCode: string;

  @ApiProperty({ description: 'The first day the cost applies (ISO date)', example: '2027-01-01' })
  @IsDateString()
  validFrom: string;

  @ApiPropertyOptional({
    description: 'The last day the cost applies (ISO date); open-ended without it',
    nullable: true,
  })
  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}
