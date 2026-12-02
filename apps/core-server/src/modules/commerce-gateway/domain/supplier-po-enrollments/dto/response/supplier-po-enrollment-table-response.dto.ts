import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierPoEnrollmentResponseDto } from './supplier-po-enrollment-response.dto';

export class SupplierPoEnrollmentTableResponseDto extends TableResponseDto<SupplierPoEnrollmentResponseDto> {
  @ApiProperty({ type: [SupplierPoEnrollmentResponseDto] })
  declare result: SupplierPoEnrollmentResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
