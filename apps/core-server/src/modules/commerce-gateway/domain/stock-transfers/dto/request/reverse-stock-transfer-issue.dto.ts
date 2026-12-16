import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ReverseStockTransferIssueDto {
  @ApiProperty({ description: 'Why the stock is taken back', maxLength: 1000, example: 'Sent by mistake' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}
