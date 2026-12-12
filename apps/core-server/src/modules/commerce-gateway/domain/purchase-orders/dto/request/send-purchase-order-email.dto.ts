import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsEmail, IsOptional } from 'class-validator';

export class SendPurchaseOrderEmailDto {
  @Trim()
  @ApiPropertyOptional({ description: "Override recipient email; defaults to the order email, else the supplier's" })
  @IsOptional()
  @IsEmail()
  email?: string | null;
}
