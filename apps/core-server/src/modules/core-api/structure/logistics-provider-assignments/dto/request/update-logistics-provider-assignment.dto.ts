import { PickType } from '@nestjs/swagger';
import { CreateLogisticsProviderAssignmentDto } from './create-logistics-provider-assignment.dto';

export class UpdateLogisticsProviderAssignmentDto extends PickType(CreateLogisticsProviderAssignmentDto, [
  'logisticsProviderAccountId',
  'isEnabled',
] as const) {}
