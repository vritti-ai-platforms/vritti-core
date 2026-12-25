import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsUUID } from 'class-validator';

export class PropertyValuesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ description: 'The property whose values are listed', format: 'uuid' })
  @IsUUID('7')
  propertyId: string;
}
