import { ApiProperty } from '@nestjs/swagger';

export class LogisticsWebhookCheckStartedResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'Test shipment SF18935264635 booked and cancelled.' })
  message: string;

  @ApiProperty({
    description: "The provider's number for the dummy shipment whose updates should reach the webhook",
    example: 'SF18935264635',
  })
  reference: string;
}
