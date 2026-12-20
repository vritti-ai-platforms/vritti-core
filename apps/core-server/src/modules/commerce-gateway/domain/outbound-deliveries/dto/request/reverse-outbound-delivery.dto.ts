import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ReverseOutboundDeliveryDto {
  @ApiProperty({ description: 'Where at this site the stock taken back goes', format: 'uuid' })
  @IsUUID('7')
  returnLocationId: string;
}
