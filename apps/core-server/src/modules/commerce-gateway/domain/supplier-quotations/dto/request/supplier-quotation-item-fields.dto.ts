import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class SupplierQuotationItemFieldsDto {
  @Trim()
  @ApiPropertyOptional({
    description:
      "Supplier's code for the item; used when posting creates the supplier item. Refused while the organization doesn't let the purchasing organization add supplier items; leave it out to keep the line's code",
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierItemCode?: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: "Quoted price in the supplier item's unit and currency" })
  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      "MRP printed on the pack, in the line's unit and the quotation's currency; posting records it on the item's MRPs when new. While the organization doesn't let the purchasing organization record MRPs, it must be one the item has",
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'Scheme: quantity bought for the free quantity', example: 10, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number | null;

  @ApiPropertyOptional({ description: 'Scheme: free quantity per bought block', example: 1, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number | null;
}
