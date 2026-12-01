import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierLegalEntityActiveDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  isActive: boolean;
}
