import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierPurchasingOrgActiveDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  isActive: boolean;
}
