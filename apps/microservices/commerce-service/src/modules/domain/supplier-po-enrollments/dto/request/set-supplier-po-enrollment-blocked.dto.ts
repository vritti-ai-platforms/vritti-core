import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierPoEnrollmentBlockedDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  purchasingBlocked: boolean;
}
