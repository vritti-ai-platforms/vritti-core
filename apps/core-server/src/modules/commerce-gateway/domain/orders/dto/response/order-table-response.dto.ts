import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { OrderResponseDto } from './order-response.dto';

export class OrderTableRowResponseDto extends OrderResponseDto {
  @ApiProperty({ description: 'How many packages the order has' })
  packageCount: number;

  @ApiProperty({ description: 'Units ordered across its lines' })
  itemQuantity: number;

  @ApiPropertyOptional({
    description: 'Grams across its packages; null until it has packages and every one of them is sealed',
    nullable: true,
  })
  packedWeightGrams: number | null;
}

export class OrderTableResponseDto extends TableResponseDto<OrderTableRowResponseDto> {
  @ApiProperty({ type: [OrderTableRowResponseDto] })
  declare result: OrderTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
