import { ApiProperty } from '@nestjs/swagger';

export class CreatedCustomerBillingSettlementResponseDto {
  @ApiProperty({ description: "ID of the payment recorded against the seller's invoice" })
  id: string;
}
