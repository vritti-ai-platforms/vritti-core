import { ApiProperty } from '@nestjs/swagger';

export class CreatedSalesInvoiceSettlementResponseDto {
  @ApiProperty({ description: "ID of the payment recorded against the seller's invoice" })
  id: string;
}
