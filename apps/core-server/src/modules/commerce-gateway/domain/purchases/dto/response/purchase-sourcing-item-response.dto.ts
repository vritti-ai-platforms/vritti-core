import { ApiProperty } from '@nestjs/swagger';
import { PurchaseAllocationResponseDto } from './purchase-allocation-response.dto';

export class PurchaseSourcingAllocationResponseDto extends PurchaseAllocationResponseDto {
  @ApiProperty({
    description:
      'Whether the allocation can still change: the purchase is open and receiving and its item is not released',
  })
  isEditable: boolean;
}
