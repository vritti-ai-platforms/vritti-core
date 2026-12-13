import { EnsureLegalEntityPartyDto } from '@domain/parties/dto/request/ensure-legal-entity-party.dto';
import { type EnsuredLegalEntityParty, PartiesDomainService } from '@domain/parties/services/parties.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class LegalEntityPartiesController {
  private readonly logger = new Logger(LegalEntityPartiesController.name);

  constructor(private readonly service: PartiesDomainService) {}

  // Creates a legal entity's party, or brings its name and country in line with the legal entity's — core calls it
  // after every legal entity create and rename, and for the backfill
  @MessagePattern({ cmd: 'org.legalEntityParties.ensure' })
  ensure(@Payload() dto: EnsureLegalEntityPartyDto): Promise<EnsuredLegalEntityParty> {
    this.logger.log(`legalEntityParties.ensure — legalEntityId: ${dto.legalEntityId}`);
    return this.service.ensureLegalEntityParty(dto);
  }

  // Removes the party of a legal entity core is removing
  @MessagePattern({ cmd: 'org.legalEntityParties.delete' })
  delete(@Payload() data: { legalEntityId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.delete — legalEntityId: ${data.legalEntityId}`);
    return this.service.deleteLegalEntityParty(data.legalEntityId);
  }
}
