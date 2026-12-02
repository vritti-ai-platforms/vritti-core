import { IsUUID } from 'class-validator';
import { CreateSupplierLeEnrollmentDto } from './create-supplier-le-enrollment.dto';

export class CreateOrgSupplierLeEnrollmentDto extends CreateSupplierLeEnrollmentDto {
  @IsUUID('7')
  legalEntityId: string;
}
