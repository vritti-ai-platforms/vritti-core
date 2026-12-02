import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierLeEnrollmentResponseDto } from './supplier-le-enrollment-response.dto';

export class SupplierLeEnrollmentTableResponseDto extends TableResponseDto<SupplierLeEnrollmentResponseDto> {
  @ApiProperty({ type: [SupplierLeEnrollmentResponseDto] })
  declare result: SupplierLeEnrollmentResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
