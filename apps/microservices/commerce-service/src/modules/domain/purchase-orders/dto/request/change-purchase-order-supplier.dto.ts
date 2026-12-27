import { Type } from 'class-transformer';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { ExchangeRatioDto } from '@/db/schema';

export class ChangePurchaseOrderSupplierDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate?: ExchangeRatioDto;
}
