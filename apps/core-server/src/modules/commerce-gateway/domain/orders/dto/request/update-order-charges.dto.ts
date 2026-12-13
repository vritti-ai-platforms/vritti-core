import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';

export class UpdateOrderChargesDto {
  @ApiProperty({ type: CurrencyAmountDto, description: "Delivery charge, in the order's currency" })
  @IsCurrency()
  deliveryCharge: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: "Discount taken off the order, in the order's currency" })
  @IsCurrency()
  discountAmount: CurrencyAmountDto;
}
