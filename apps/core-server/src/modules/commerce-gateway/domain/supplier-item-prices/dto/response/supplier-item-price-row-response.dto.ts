import { ApiPropertyOptional } from '@nestjs/swagger';
import { SupplierItemPriceResponseDto } from './supplier-item-price-response.dto';

export class SupplierItemPriceRowResponseDto extends SupplierItemPriceResponseDto {
  @ApiPropertyOptional({
    description: 'Name of the site the price is for; null for every site',
    type: String,
    nullable: true,
  })
  siteName: string | null;

  @ApiPropertyOptional({
    description: 'Code of the site the price is for; null for every site',
    type: String,
    nullable: true,
  })
  siteCode: string | null;
}
