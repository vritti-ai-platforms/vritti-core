import { IsUUID } from 'class-validator';

export class SetSupplierSitePaymentTermDto {
  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  siteId: string;

  @IsUUID('7')
  paymentTermId: string;
}
