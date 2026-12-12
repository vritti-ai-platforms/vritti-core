import { IsOptional, IsUUID } from 'class-validator';

export class SetPurchaseOrderSupplierContactDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsUUID('7')
  orderPersonId?: string | null;

  @IsOptional()
  @IsUUID('7')
  orderEmailCommunicationId?: string | null;

  @IsOptional()
  @IsUUID('7')
  orderPhoneCommunicationId?: string | null;

  @IsOptional()
  @IsUUID('7')
  orderAddressId?: string | null;
}
