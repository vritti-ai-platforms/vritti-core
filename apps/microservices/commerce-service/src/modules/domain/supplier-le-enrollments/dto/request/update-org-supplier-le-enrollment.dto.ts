import { IsUUID } from 'class-validator';
import { UpdateSupplierLeEnrollmentDto } from './update-supplier-le-enrollment.dto';

export class UpdateOrgSupplierLeEnrollmentDto extends UpdateSupplierLeEnrollmentDto {
  @IsUUID('7')
  legalEntityId: string;
}
