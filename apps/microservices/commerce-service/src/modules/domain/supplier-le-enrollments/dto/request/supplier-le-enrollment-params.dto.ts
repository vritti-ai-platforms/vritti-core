import { IsUUID } from 'class-validator';

export class SupplierLeEnrollmentParamsDto {
  @IsUUID('7')
  supplierId: string;
}
