import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierPurchasingOrgBlockedDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  purchasingBlocked: boolean;
}
