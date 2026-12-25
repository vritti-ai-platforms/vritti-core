import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateSalesAreaInternalDto {
  @ApiProperty({ description: 'One of the channels the sales organization sells through', example: 'uuid-here' })
  @IsUUID('7')
  distributionChannelId: string;

  @ApiProperty({ description: 'One of the divisions the sales organization sells', example: 'uuid-here' })
  @IsUUID('7')
  divisionId: string;
}
