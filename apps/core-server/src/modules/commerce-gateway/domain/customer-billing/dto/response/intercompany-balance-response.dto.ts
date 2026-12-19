import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class IntercompanyLegalEntityResponseDto {
  @ApiProperty({ description: 'Legal entity ID' })
  id: string;

  @ApiProperty({ description: 'Legal entity name', example: 'PVS Pharma LLP' })
  name: string;
}

export class IntercompanyBalanceResponseDto {
  @ApiProperty({ type: IntercompanyLegalEntityResponseDto, description: 'The legal entity that raised the invoices' })
  sellerLegalEntity: IntercompanyLegalEntityResponseDto;

  @ApiProperty({ type: IntercompanyLegalEntityResponseDto, description: 'The legal entity that owes them' })
  buyerLegalEntity: IntercompanyLegalEntityResponseDto;

  @ApiProperty({ description: 'Invoices not yet fully paid', example: 3 })
  openInvoiceCount: number;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Total of the invoices, tax included' })
  invoicedAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Taken back by credit notes' })
  creditedAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Settled so far' })
  paidAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What the buyer still owes the seller' })
  outstandingAmount: CurrencyAmountDto;
}
