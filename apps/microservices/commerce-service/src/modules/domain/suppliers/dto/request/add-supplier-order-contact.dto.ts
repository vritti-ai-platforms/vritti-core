import { IsUUID } from 'class-validator';

export class AddSupplierOrderContactDto {
  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  relationshipId: string;
}
