import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { OrgSupplierLeEnrollmentResponseDto } from './org-supplier-le-enrollment-response.dto';

export class OrgSupplierLeEnrollmentTableResponseDto extends TableResponseDto<OrgSupplierLeEnrollmentResponseDto> {
  @ApiProperty({ type: [OrgSupplierLeEnrollmentResponseDto] })
  declare result: OrgSupplierLeEnrollmentResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
