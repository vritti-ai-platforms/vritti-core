import { ApiProperty, OmitType } from '@nestjs/swagger';
import { SupplierLeEnrollmentResponseDto } from './supplier-le-enrollment-response.dto';

// A supplier's record in one legal entity as the organization reads it: named by its legal entity; the purchasing orgs
// are the supplier's own tab there, not repeated per legal entity, and its site is on the supplier's own page
export class OrgSupplierLeEnrollmentResponseDto extends OmitType(SupplierLeEnrollmentResponseDto, [
  'purchasingOrganizations',
  'supplyingSite',
] as const) {
  @ApiProperty({ description: 'Name of the legal entity', example: 'PVS Pharma Pvt Ltd' })
  legalEntityName: string;
}
