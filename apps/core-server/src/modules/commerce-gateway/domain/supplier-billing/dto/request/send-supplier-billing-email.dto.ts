import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsEmail, IsOptional } from 'class-validator';

export class SendSupplierBillingEmailDto {
  @Trim()
  @ApiPropertyOptional({ description: "Address to send the self-invoice to; defaults to the supplier's email" })
  @IsOptional()
  @IsEmail()
  email?: string | null;
}
