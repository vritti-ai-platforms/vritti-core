import { ApiProperty } from '@nestjs/swagger';

export class ParkedEventsCountResponseDto {
  @ApiProperty({ description: 'Parked events the deployment holds', example: 3 })
  count: number;
}
