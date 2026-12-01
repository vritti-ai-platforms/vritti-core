import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { OrgSupplierLegalEntityResponseDto } from './org-supplier-legal-entity-response.dto';

export class OrgSupplierLegalEntityTableResponseDto extends TableResponseDto<OrgSupplierLegalEntityResponseDto> {
  @ApiProperty({ type: [OrgSupplierLegalEntityResponseDto] })
  declare result: OrgSupplierLegalEntityResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
