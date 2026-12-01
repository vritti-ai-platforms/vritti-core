import { PickType } from '@nestjs/swagger';
import { CreateLogisticsProviderAssignmentDto } from './create-logistics-provider-assignment.dto';

// The level and the provider are fixed; the account and the on/off switch can change
export class UpdateLogisticsProviderAssignmentDto extends PickType(CreateLogisticsProviderAssignmentDto, [
  'logisticsProviderAccountId',
  'isEnabled',
] as const) {}
