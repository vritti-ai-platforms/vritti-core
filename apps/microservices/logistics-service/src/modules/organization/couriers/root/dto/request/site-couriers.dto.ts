import { IsOptional, IsUUID } from 'class-validator';

export class SiteCouriersDto {
  @IsUUID()
  siteId: string;

  @IsOptional()
  @IsUUID()
  legalEntityId: string | null;
}
