import { ApiProperty } from '@nestjs/swagger';

export class SupplierSitePaymentTermResponseDto {
  @ApiProperty({ description: 'Receiving site ID' })
  siteId: string;

  @ApiProperty({ description: 'Receiving site name' })
  siteName: string;

  @ApiProperty({ description: 'Receiving site code' })
  siteCode: string;

  @ApiProperty({ description: "Payment term the site's orders carry" })
  paymentTermId: string;

  @ApiProperty({ description: 'Name of that payment term' })
  paymentTermName: string;
}
