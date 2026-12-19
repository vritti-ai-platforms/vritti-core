import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { SETTLEMENT_METHODS, type SettlementMethod } from '../../constants/customer-billing.constants';

export class RecordCustomerBillingSettlementDto {
  @ApiProperty({ type: CurrencyAmountDto, description: "Amount settled, in the invoice's currency" })
  @Type(() => CurrencyAmountDto)
  @IsCurrency()
  amount: CurrencyAmountDto;

  @ApiProperty({ description: 'Date the money moved, or the netting was agreed (YYYY-MM-DD)', example: '2026-12-16' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'paymentDate must be YYYY-MM-DD' })
  paymentDate: string;

  @ApiProperty({
    description:
      'BANK_TRANSFER when money moved between the companies; NETTING when set off against what the seller owes the buyer',
    enum: SETTLEMENT_METHODS,
  })
  @IsIn(SETTLEMENT_METHODS)
  method: SettlementMethod;

  @ApiPropertyOptional({
    description: "The bank transfer's reference, or the netting's",
    type: String,
    nullable: true,
    maxLength: 100,
    example: 'UTR 412345678901',
  })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  reference?: string | null;
}
