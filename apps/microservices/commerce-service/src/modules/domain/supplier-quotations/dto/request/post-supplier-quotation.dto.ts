import { ArrayUnique, IsArray, IsOptional, IsUUID } from 'class-validator';

export class PostSupplierQuotationDto {
  @IsUUID('7')
  quotationId: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  siteIds?: string[];
}
