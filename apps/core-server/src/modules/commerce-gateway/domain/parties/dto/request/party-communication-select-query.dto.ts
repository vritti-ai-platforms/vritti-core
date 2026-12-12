import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Equals, IsIn, IsOptional, IsUUID } from 'class-validator';
import { PartySelectQueryDto } from './party-select-query.dto';

export const PARTY_COMMUNICATION_SELECT_CHANNELS = ['EMAIL', 'PHONE'] as const;
export type PartyCommunicationSelectChannel = (typeof PARTY_COMMUNICATION_SELECT_CHANNELS)[number];

export const PartyCommunicationSelectModeValues = {
  PLAIN: 'plain',
  ORDERING: 'ordering',
} as const;

class PartyCommunicationSelectFiltersDto extends PartySelectQueryDto {
  @ApiProperty({ description: 'Channel of the communications to list', enum: PARTY_COMMUNICATION_SELECT_CHANNELS })
  @IsIn(PARTY_COMMUNICATION_SELECT_CHANNELS)
  channel: PartyCommunicationSelectChannel;
}

export class PartyCommunicationSelectQueryDto extends PartyCommunicationSelectFiltersDto {
  @ApiProperty({ enum: [PartyCommunicationSelectModeValues.PLAIN], description: "The party's own communications" })
  @Equals(PartyCommunicationSelectModeValues.PLAIN)
  mode: typeof PartyCommunicationSelectModeValues.PLAIN;
}

export class OrderingPartyCommunicationSelectQueryDto extends PartyCommunicationSelectFiltersDto {
  @ApiProperty({
    enum: [PartyCommunicationSelectModeValues.ORDERING],
    description:
      "Communications an order to a supplier may go to: the supplier company's (partyId) and the chosen contact person's, grouped by party",
  })
  @Equals(PartyCommunicationSelectModeValues.ORDERING)
  mode: typeof PartyCommunicationSelectModeValues.ORDERING;

  @ApiPropertyOptional({ description: 'The chosen contact person (PERSON party ID) of the supplier company' })
  @IsOptional()
  @IsUUID('7')
  personId?: string;
}

export const PARTY_COMMUNICATION_SELECT_MODES = {
  [PartyCommunicationSelectModeValues.PLAIN]: PartyCommunicationSelectQueryDto,
  [PartyCommunicationSelectModeValues.ORDERING]: OrderingPartyCommunicationSelectQueryDto,
} as const;
