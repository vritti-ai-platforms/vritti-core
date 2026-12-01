import { IsUUID } from 'class-validator';

export class PostSupplierQuotationDto {
  @IsUUID('7')
  quotationId: string;
}
