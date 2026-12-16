import { PartialType, PickType } from '@nestjs/swagger';
import { CreatePayoutAccountDto } from './create-payout-account.dto';

export class UpdatePayoutAccountDto extends PartialType(
  PickType(CreatePayoutAccountDto, ['gatewayAccountId'] as const),
) {}
