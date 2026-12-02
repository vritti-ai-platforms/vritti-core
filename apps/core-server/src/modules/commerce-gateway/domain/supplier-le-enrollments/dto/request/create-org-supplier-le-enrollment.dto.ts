import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateSupplierLeEnrollmentDto } from './create-supplier-le-enrollment.dto';

export class CreateOrgSupplierLeEnrollmentDto extends OmitType(CreateSupplierLeEnrollmentDto, ['supplierId'] as const) {
  @ApiProperty({ description: 'The legal entity of the org to enroll the supplier in' })
  @IsUUID('7')
  legalEntityId: string;
}
