import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import {
  BILLED_COST_CATEGORIES,
  type BilledCostCategory,
  type CostDistributionMethod,
  CostDistributionMethodValues,
  ExchangeRatioDto,
} from '@/db/schema';

export class ImportCostFieldsDto {
  @IsUUID('7')
  consignmentId: string;

  @IsUUID('7')
  payeeSupplierId: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @IsCurrency()
  amount: CurrencyAmountDto;

  // What the amount's currency is worth in the consignment's; the purchasing rate on the arrival date unless given
  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate?: ExchangeRatioDto | null;

  @IsIn(Object.values(CostDistributionMethodValues))
  distribution: CostDistributionMethod;

  @IsBoolean()
  inCustomsValue: boolean;
}

export class AddImportCostDto extends ImportCostFieldsDto {
  @IsIn(BILLED_COST_CATEGORIES)
  category: BilledCostCategory;
}

// A cost keeps what it is for
export class UpdateImportCostDto extends ImportCostFieldsDto {
  @IsUUID('7')
  id: string;
}
