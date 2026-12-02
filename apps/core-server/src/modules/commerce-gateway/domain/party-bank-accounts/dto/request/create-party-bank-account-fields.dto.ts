import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { PartyBankAccountFieldsDto } from './party-bank-account-fields.dto';

// A new bank account's fields: its details plus whether it starts active
export class CreatePartyBankAccountFieldsDto extends PartyBankAccountFieldsDto {
  @ApiPropertyOptional({ description: 'Whether the account is active', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
