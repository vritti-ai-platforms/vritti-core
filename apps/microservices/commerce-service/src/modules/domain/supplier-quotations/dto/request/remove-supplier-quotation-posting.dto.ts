import { IsUUID } from 'class-validator';

export class RemoveSupplierQuotationPostingDto {
  @IsUUID('7')
  quotationId: string;
}
