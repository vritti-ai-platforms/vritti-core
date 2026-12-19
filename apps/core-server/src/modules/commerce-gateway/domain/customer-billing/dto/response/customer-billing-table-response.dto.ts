import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CustomerBillingResponseDto } from './customer-billing-response.dto';

export class CustomerBillingTableResponseDto extends TableResponseDto<CustomerBillingResponseDto> {
  @ApiProperty({ type: [CustomerBillingResponseDto] })
  declare result: CustomerBillingResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
