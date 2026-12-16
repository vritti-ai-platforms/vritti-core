import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateLogisticsProviderAccountDto } from './create-logistics-provider-account.dto';

export class UpdateLogisticsProviderAccountDto extends PartialType(
  OmitType(CreateLogisticsProviderAccountDto, ['providerCode', 'webhookCode'] as const),
) {}
