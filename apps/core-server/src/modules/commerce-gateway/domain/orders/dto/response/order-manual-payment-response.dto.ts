import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { ORDER_PAYMENT_METHODS, type OrderPaymentMethodValue } from '../../order-statuses';

export class OrderManualPaymentResponseDto {
  @ApiProperty({ description: 'Payment ID' })
  id: string;

  @ApiProperty({ type: CurrencyAmountDto })
  amount: CurrencyAmountDto;

  @ApiProperty({ enum: ORDER_PAYMENT_METHODS, example: 'CASH' })
  method: OrderPaymentMethodValue;

  @ApiPropertyOptional({ description: 'The transaction id or other trace', nullable: true })
  reference: string | null;

  @ApiProperty({ description: 'ISO timestamp when it was paid' })
  paidAt: string;

  @ApiPropertyOptional({ nullable: true })
  notes: string | null;

  @ApiProperty({ description: 'ISO timestamp when it was recorded' })
  createdAt: string;
}

export class CreatedOrderManualPaymentResponseDto {
  @ApiProperty({ description: 'The new payment' })
  id: string;
}
