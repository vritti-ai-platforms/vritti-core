import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { IsObject } from 'class-validator';

export class GatewayConfigsTableDto {
  @IsObject()
  page: TablePageRequest;
}
