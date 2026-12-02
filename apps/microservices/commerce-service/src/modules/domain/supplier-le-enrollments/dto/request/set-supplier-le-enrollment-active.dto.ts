import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierLeEnrollmentActiveDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  isActive: boolean;
}
