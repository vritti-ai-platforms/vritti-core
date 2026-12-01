import { IsUUID } from 'class-validator';

export class SupplierLegalEntityParamsDto {
  @IsUUID('7')
  supplierId: string;
}
