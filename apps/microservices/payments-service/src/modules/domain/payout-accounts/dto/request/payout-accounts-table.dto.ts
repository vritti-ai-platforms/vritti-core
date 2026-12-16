import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { IsObject, IsUUID } from 'class-validator';

export class PayoutAccountsTableDto {
  @IsUUID()
  bankAccountId: string;

  @IsObject()
  page: TablePageRequest;
}
