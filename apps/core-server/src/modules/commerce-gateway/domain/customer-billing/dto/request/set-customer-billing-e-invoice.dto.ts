import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SetCustomerBillingEInvoiceDto {
  @ApiProperty({
    description: "The tax authority's e-invoice reference number",
    maxLength: 64,
    example: '6a1f4c0e2b9d8f7a3c5e1b0d9f8e7a6c5b4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f',
  })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  reference: string;

  @ApiProperty({ description: 'Acknowledgement number', maxLength: 30, example: '112410000123456' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  ackNumber: string;

  @ApiProperty({ description: 'Acknowledgement date and time (ISO 8601)', example: '2026-12-16T10:30:00+05:30' })
  @IsDateString({ strict: true })
  ackDate: string;
}
