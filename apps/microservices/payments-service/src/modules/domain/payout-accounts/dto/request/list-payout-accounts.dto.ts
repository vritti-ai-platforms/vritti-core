import { IsUUID } from 'class-validator';

export class ListPayoutAccountsDto {
  @IsUUID()
  legalEntityId: string;
}
