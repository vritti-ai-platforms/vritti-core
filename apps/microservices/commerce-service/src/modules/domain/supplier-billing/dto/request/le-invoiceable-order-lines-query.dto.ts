import { IsUUID } from 'class-validator';

export class LeInvoiceableOrderLinesQueryDto {
  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  siteId: string;
}
