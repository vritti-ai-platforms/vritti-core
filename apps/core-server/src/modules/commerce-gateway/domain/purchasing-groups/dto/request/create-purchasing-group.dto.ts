import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreatePurchasingGroupDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unique code within the organization', example: 'pharma' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Display name of the buyer desk', example: 'Pharma desk' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @Trim()
  @ApiPropertyOptional({
    description: 'E-mail printed on purchase orders as the buyer contact',
    example: 'pharma@acme.com',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  @Trim()
  @ApiPropertyOptional({
    description: 'Phone printed on purchase orders as the buyer contact',
    example: '+91 98450 12345',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string | null;
}
