import type { LegalEntityTradeNameDto } from '@domain/parties/dto/entity/legal-entity-trade-name.dto';
import { EnsureLegalEntityPartyDto } from '@domain/parties/dto/request/ensure-legal-entity-party.dto';
import { type EnsuredLegalEntityParty, PartiesDomainService } from '@domain/parties/services/parties.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LegalEntityPartiesService } from './services/legal-entity-parties-root.service';

@Controller()
export class LegalEntityPartiesController {
  private readonly logger = new Logger(LegalEntityPartiesController.name);

  constructor(
    private readonly service: PartiesDomainService,
    private readonly rootService: LegalEntityPartiesService,
  ) {}

  // Creates a legal entity's party, or brings its legal name, country and given trade name in line, inside core's transaction
  @MessagePattern({ cmd: 'org.legalEntityParties.ensure' })
  ensure(@Payload() dto: EnsureLegalEntityPartyDto): Promise<EnsuredLegalEntityParty> {
    this.logger.log(`legalEntityParties.ensure — legalEntityId: ${dto.legalEntityId}`);
    return this.service.ensureLegalEntityParty(dto);
  }

  // Lists the trade name of every legal entity's party, for core's structure aggregate
  @MessagePattern({ cmd: 'org.legalEntityParties.listTradeNames' })
  listTradeNames(): Promise<LegalEntityTradeNameDto[]> {
    this.logger.log('legalEntityParties.listTradeNames');
    return this.service.listLegalEntityTradeNames();
  }

  // Removes the party of a legal entity core is removing
  @MessagePattern({ cmd: 'org.legalEntityParties.delete' })
  delete(@Payload() data: { legalEntityId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.delete — legalEntityId: ${data.legalEntityId}`);
    return this.rootService.delete(data.legalEntityId);
  }
}
