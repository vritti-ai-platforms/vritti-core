import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsDateString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ORDER_PAYMENT_METHODS, type OrderPaymentMethodValue } from '../../order-statuses';

export class OrderManualPaymentDto {
  @ApiProperty({ type: CurrencyAmountDto, description: "Amount received, in the order's currency" })
  @IsCurrency()
  amount: CurrencyAmountDto;

  @ApiProperty({ description: 'How it was paid', enum: ORDER_PAYMENT_METHODS, example: 'UPI' })
  @IsIn(ORDER_PAYMENT_METHODS)
  method: OrderPaymentMethodValue;

  @Trim()
  @ApiPropertyOptional({
    description: 'The UPI or bank transaction id, card slip number or other trace',
    example: 'UPI-412398765432',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string | null;

  @ApiProperty({ description: 'ISO timestamp when it was paid', example: '2026-12-13T10:30:00.000Z' })
  @IsDateString()
  paidAt: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Notes', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
