import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';

export class ChangePurchaseOrderSupplierDto {
  @ApiProperty({ description: 'Supplier ID' })
  @IsUUID('7')
  supplierId: string;

  @ApiPropertyOptional({
    description:
      "1 unit of the new currency in the legal entity's currency, when the new supplier moves the PO into a currency other than the legal entity's",
    type: () => ExchangeRatioDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate?: ExchangeRatioDto;
}
