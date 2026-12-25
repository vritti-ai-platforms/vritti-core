import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CartResponseDto } from './cart-response.dto';

export class CartTableResponseDto extends TableResponseDto<CartResponseDto> {
  @ApiProperty({ type: [CartResponseDto] })
  declare result: CartResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
