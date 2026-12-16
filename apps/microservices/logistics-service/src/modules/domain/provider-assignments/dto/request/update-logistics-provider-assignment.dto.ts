import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class UpdateLogisticsProviderAssignmentDto {
  @IsUUID()
  id: string;

  @IsOptional()
  @IsUUID()
  logisticsProviderAccountId?: string | null;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}
