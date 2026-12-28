import { ApiExtraModels, ApiProperty, getSchemaPath } from '@nestjs/swagger';
import {
  InternalSupplyAmountResponseDto,
  InternalSupplyNoPriceResponseDto,
  type InternalSupplyPriceResponseDto,
} from './internal-supply-price-response.dto';
import { PurchaseAllocationResponseDto } from './purchase-allocation-response.dto';

@ApiExtraModels(InternalSupplyAmountResponseDto, InternalSupplyNoPriceResponseDto)
export class PurchaseSourcingAllocationResponseDto extends PurchaseAllocationResponseDto {
  @ApiProperty({
    description:
      'Whether the allocation can still change: the purchase is open and receiving and its item is not released',
  })
  isEditable: boolean;

  @ApiProperty({
    description: 'What one unit comes to from one of our sites, whose allocations keep no price; null for others',
    nullable: true,
    oneOf: [
      { $ref: getSchemaPath(InternalSupplyAmountResponseDto) },
      { $ref: getSchemaPath(InternalSupplyNoPriceResponseDto) },
    ],
  })
  supplyPrice: InternalSupplyPriceResponseDto | null;
}
