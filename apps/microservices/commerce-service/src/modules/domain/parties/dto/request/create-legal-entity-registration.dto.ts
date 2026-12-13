import { IsUUID } from 'class-validator';
import { CreatePartyRegistrationDto } from './create-party-registration.dto';

export class CreateLegalEntityRegistrationDto extends CreatePartyRegistrationDto {
  @IsUUID()
  legalEntityId: string;
}
