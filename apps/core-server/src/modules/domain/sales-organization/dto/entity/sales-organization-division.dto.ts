import { ApiProperty } from '@nestjs/swagger';
import type { SalesOrganizationDivisionDetail } from '../../repositories/sales-organization-division.repository';

export class SalesOrganizationDivisionDto {
  @ApiProperty({ example: 'uuid-here' })
  divisionId: string;

  @ApiProperty({ example: 'General' })
  divisionName: string;

  @ApiProperty({ example: 'general' })
  divisionCode: string;

  // Creates a DTO from a sales organization's division row
  static from(row: SalesOrganizationDivisionDetail): SalesOrganizationDivisionDto {
    const dto = new SalesOrganizationDivisionDto();
    dto.divisionId = row.divisionId;
    dto.divisionName = row.divisionName;
    dto.divisionCode = row.divisionCode;
    return dto;
  }
}
