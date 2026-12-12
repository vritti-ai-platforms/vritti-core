import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsIn, IsOptional, IsUUID } from 'class-validator';
import { PartyCommunicationChannelValues } from '@/db/schema';

export const PARTY_COMMUNICATION_SELECT_CHANNELS = [
  PartyCommunicationChannelValues.EMAIL,
  PartyCommunicationChannelValues.PHONE,
] as const;
export type PartyCommunicationSelectChannel = (typeof PARTY_COMMUNICATION_SELECT_CHANNELS)[number];

export const PartyCommunicationSelectModeValues = {
  PLAIN: 'plain',
  ORDERING: 'ordering',
} as const;

class PartyCommunicationSelectFiltersDto extends SelectOptionsQueryDto {
  @IsUUID('7')
  partyId: string;

  @IsIn(PARTY_COMMUNICATION_SELECT_CHANNELS)
  channel: PartyCommunicationSelectChannel;
}

export class PartyCommunicationsSelectQueryDto extends PartyCommunicationSelectFiltersDto {
  @Equals(PartyCommunicationSelectModeValues.PLAIN)
  mode: typeof PartyCommunicationSelectModeValues.PLAIN;
}

export class OrderingPartyCommunicationsSelectQueryDto extends PartyCommunicationSelectFiltersDto {
  @Equals(PartyCommunicationSelectModeValues.ORDERING)
  mode: typeof PartyCommunicationSelectModeValues.ORDERING;

  @IsOptional()
  @IsUUID('7')
  personId?: string;
}

export const PARTY_COMMUNICATION_SELECT_MODES = {
  [PartyCommunicationSelectModeValues.PLAIN]: PartyCommunicationsSelectQueryDto,
  [PartyCommunicationSelectModeValues.ORDERING]: OrderingPartyCommunicationsSelectQueryDto,
} as const;
