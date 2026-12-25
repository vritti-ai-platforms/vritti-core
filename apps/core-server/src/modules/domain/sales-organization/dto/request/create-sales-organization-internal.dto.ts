import { ApiProperty } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSalesOrganizationInternalDto {
  @ApiProperty({ description: 'The legal entity that sells through it (fixed once created)', example: 'uuid-here' })
  @IsUUID('7')
  legalEntityId: string;

  @ApiProperty({ description: 'Sales organization name', example: 'Sanjeevani Online' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ description: 'Sales organization code (unique per organization)', example: 'sanjeevani-online' })
  @IsString()
  @MaxLength(100)
  @IsCode()
  code: string;
}
