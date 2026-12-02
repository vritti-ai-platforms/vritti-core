import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierPoEnrollmentActiveDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  isActive: boolean;
}
