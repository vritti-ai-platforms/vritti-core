import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import {
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
  type DeliveryCostDistribution,
  DeliveryCostDistributionValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class UpdateImportCostDto {
  @ApiProperty({
    description:
      'Who bills it: a supplier of the goods, a carrier for freight, an insurer for insurance or a customs agent for customs clearance',
    format: 'uuid',
  })
  @IsUUID('7')
  payeeSupplierId: string;

  @Trim()
  @ApiPropertyOptional({ example: 'Hamburg to Nhava Sheva', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What was agreed, in any currency' })
  @IsCurrency()
  amount: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: ExchangeRatioDto,
    description:
      "What the amount's currency is worth in the consignment's; the purchasing rate on its arrival date unless given",
    nullable: true,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate?: ExchangeRatioDto | null;

  @ApiProperty({ enum: Object.values(DeliveryCostDistributionValues), description: 'How the goods share it' })
  @IsIn(Object.values(DeliveryCostDistributionValues))
  distribution: DeliveryCostDistribution;

  @ApiProperty({
    description: 'Whether customs counts it, as the freight to the country; not that within it, nor customs clearance',
  })
  @IsBoolean()
  inCustomsValue: boolean;
}

export class AddImportCostDto extends UpdateImportCostDto {
  @ApiProperty({ enum: Object.values(DeliveryCostCategoryValues), description: 'CUSTOMS is the customs clearance fee' })
  @IsIn(Object.values(DeliveryCostCategoryValues))
  category: DeliveryCostCategory;
}
