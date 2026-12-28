import { ApiExtraModels, ApiProperty, getSchemaPath } from '@nestjs/swagger';
import { PurchaseOrderResponseDto } from './purchase-order-response.dto';
import {
  PurchaseOrderCostNotShownResponseDto,
  PurchaseOrderOwnPricesResponseDto,
  type PurchaseOrderSupplyTotalResponseDto,
  PurchaseOrderTransferTotalResponseDto,
} from './purchase-order-supply-cost-response.dto';

@ApiExtraModels(
  PurchaseOrderOwnPricesResponseDto,
  PurchaseOrderCostNotShownResponseDto,
  PurchaseOrderTransferTotalResponseDto,
)
export class PurchaseOrderTableRowResponseDto extends PurchaseOrderResponseDto {
  @ApiProperty({
    description: "What the order comes to: its own total, or where no invoice follows the supplying site's cost",
    oneOf: [
      { $ref: getSchemaPath(PurchaseOrderOwnPricesResponseDto) },
      { $ref: getSchemaPath(PurchaseOrderCostNotShownResponseDto) },
      { $ref: getSchemaPath(PurchaseOrderTransferTotalResponseDto) },
    ],
  })
  supplyTotal: PurchaseOrderSupplyTotalResponseDto;
}
