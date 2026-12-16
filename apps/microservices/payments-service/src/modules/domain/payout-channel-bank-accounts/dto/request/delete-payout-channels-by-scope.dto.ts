import { IsOptional, IsUUID } from 'class-validator';

export class DeletePayoutChannelsByScopeDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  appId?: string;
}
