import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class CreateInternalSupplierDto {
  @ApiProperty({ description: 'The site of the organization that supplies the others by stock transfer' })
  @IsUUID('7')
  siteId: string;

  @ApiProperty({
    type: [String],
    description: 'The purchasing organizations it supplies in (1–20), each an active one of the organization',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID('7', { each: true })
  purchasingOrganizationIds: string[];
}
