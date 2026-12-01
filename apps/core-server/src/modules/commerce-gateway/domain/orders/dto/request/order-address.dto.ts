import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

// Where a delivery order goes. City, state and pincode are what a courier needs; only line1 is required, and an order
// placed before they were kept holds its whole address there
export class OrderAddressDto {
  @Trim()
  @ApiPropertyOptional({ description: 'Who receives it, when not the customer named on the order', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: "The receiver's phone", nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string | null;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'House, building and street', example: 'Flat 4B, Lake View Apartments' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  line1: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Area or landmark', example: 'Madhapur', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  line2?: string | null;

  @Trim()
  @ApiPropertyOptional({ example: 'Hyderabad', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string | null;

  @Trim()
  @ApiPropertyOptional({ example: 'Telangana', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  state?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'Six digits', example: '500081', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Pincode must be 6 digits' })
  pincode?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'ISO 3166-1 alpha-2', example: 'IN', nullable: true })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string | null;
}
