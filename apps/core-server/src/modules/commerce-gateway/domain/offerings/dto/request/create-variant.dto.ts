import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateVariantDto {
  @ApiProperty()
  @IsUUID('7')
  salesUomId: string;

  @ApiProperty({
    type: [String],
    description: "At most one value per variant option, each named by the id of the offering's own row for it",
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('7', { each: true })
  valueIds: string[];

  @Trim()
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  externalSku?: string | null;
}
