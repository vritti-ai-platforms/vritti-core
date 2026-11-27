import { ApiProperty } from '@nestjs/swagger';

export class CreatedPurchaseSupplierBillingResponseDto {
  @ApiProperty({ description: 'The draft supplier invoice created' })
  supplierBillingId: string;
}
