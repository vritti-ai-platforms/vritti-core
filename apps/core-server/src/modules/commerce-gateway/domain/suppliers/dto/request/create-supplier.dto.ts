import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSupplierDto {
  @ApiProperty({ description: 'The party (COMPANY or PERSON) this supplier represents' })
  @IsUUID('7')
  partyId: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Supplier code, unique in the organization', example: 'sup-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @IsCode()
  code: string;

  @Trim({ nullify: true })
  @ApiPropertyOptional({ description: 'Additional notes', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @ApiProperty({ description: 'Stop buying from the supplier in every purchasing organization', example: false })
  @IsBoolean()
  purchasingBlocked: boolean;

  @ApiProperty({
    description: "Stop posting the supplier's invoices and payments in every legal entity",
    example: false,
  })
  @IsBoolean()
  postingBlocked: boolean;

  @ApiProperty({ description: 'Whether the supplier is active', example: true })
  @IsBoolean()
  isActive: boolean;
}
