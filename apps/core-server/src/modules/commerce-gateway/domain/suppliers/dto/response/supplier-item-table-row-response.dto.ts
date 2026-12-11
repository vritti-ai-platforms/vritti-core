import { ApiProperty } from '@nestjs/swagger';
import { SupplierItemResponseDto } from './supplier-item-response.dto';

export class SupplierItemTableRowResponseDto extends SupplierItemResponseDto {
  @ApiProperty({ description: 'Price rows of the item in every purchasing organization' })
  priceCount: number;

  @ApiProperty({ description: 'Purchasing organizations the item has prices in' })
  pricedPurchasingOrgCount: number;

  @ApiProperty({
    description: 'False once the item has any price: price history is never deleted, and its unit is fixed',
  })
  canDelete: boolean;
}
