import { IsUUID } from 'class-validator';

export class ListPayoutChannelsDto {
  @IsUUID()
  legalEntityId: string;
}
