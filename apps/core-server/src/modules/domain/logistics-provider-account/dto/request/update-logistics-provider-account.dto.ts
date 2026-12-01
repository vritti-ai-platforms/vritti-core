import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateLogisticsProviderAccountDto } from './create-logistics-provider-account.dto';

// An account stays with its provider and keeps its webhook code, which is the URL the provider holds; everything else
// can change
export class UpdateLogisticsProviderAccountDto extends PartialType(
  OmitType(CreateLogisticsProviderAccountDto, ['providerCode', 'webhookCode'] as const),
) {}
