import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

export class SourcingRuleMoveDefaultsQueryDto {
  @ApiProperty({ description: 'The day the order was dragged on (ISO date)', type: String })
  @IsDateString({ strict: true })
  on: string;
}
