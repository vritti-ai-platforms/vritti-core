import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class SetSupplierSitePaymentTermDto {
  @ApiProperty({ description: "Published payment term the site's orders from the supplier carry", format: 'uuid' })
  @IsUUID('7')
  paymentTermId: string;
}
