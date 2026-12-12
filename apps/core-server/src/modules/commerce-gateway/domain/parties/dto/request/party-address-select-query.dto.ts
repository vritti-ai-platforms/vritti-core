import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsUUID } from 'class-validator';

export class PartyAddressSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ description: 'The party whose active addresses to list' })
  @IsUUID('7')
  partyId: string;
}
