import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SetOutboundDeliveryTransportDocumentDto {
  @Trim()
  @ApiProperty({ description: 'Number of the transport document, e.g. an e-way bill number', example: '331009876543' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  number: string;

  @ApiProperty({ description: 'Date of the transport document', example: '2026-12-19' })
  @IsDateString({ strict: true })
  date: string;
}
