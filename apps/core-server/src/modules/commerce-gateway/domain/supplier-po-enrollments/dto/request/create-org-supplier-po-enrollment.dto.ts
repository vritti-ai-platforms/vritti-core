import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateSupplierPoEnrollmentDto } from './create-supplier-po-enrollment.dto';

export class CreateOrgSupplierPoEnrollmentDto extends OmitType(CreateSupplierPoEnrollmentDto, ['supplierId'] as const) {
  @ApiProperty({ description: 'The purchasing organization of the org to enroll the supplier in' })
  @IsUUID('7')
  purchasingOrganizationId: string;
}
