import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class SetSalesOrganizationChannelsInternalDto {
  @ApiProperty({ description: 'The channels the sales organization sells through', type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  distributionChannelIds: string[];
}
