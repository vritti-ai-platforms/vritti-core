import { ApiProperty } from '@nestjs/swagger';
import { PurchaseOrderDetailResponseDto } from './purchase-order-detail-response.dto';

export class LePurchaseOrderDetailResponseDto extends PurchaseOrderDetailResponseDto {
  @ApiProperty({ description: 'Site name (gateway-enriched)' })
  siteName: string;

  @ApiProperty({ description: 'Site code (gateway-enriched)' })
  siteCode: string;
}
