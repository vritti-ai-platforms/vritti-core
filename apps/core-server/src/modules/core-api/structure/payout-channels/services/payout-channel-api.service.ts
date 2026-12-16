import { AppDomainRepository } from '@domain/app/repositories/app.repository';
import { LegalEntityDomainRepository } from '@domain/legal-entity/repositories/legal-entity.repository';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Injectable } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { PaymentChannelTypeValues } from '@/modules/payments-gateway/payment-enums';
import type { CreatePayoutChannelDto } from '../dto/request/create-payout-channel.dto';
import type { SwitchPayoutChannelAccountDto } from '../dto/request/switch-payout-channel-account.dto';
import type { UpdatePayoutChannelDto } from '../dto/request/update-payout-channel.dto';
import type { PayoutChannelDto } from '../dto/response/payout-channel.dto';

@Injectable()
export class PayoutChannelService {
  constructor(
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
    private readonly legalEntityRepository: LegalEntityDomainRepository,
    private readonly siteRepository: SiteDomainRepository,
    private readonly appRepository: AppDomainRepository,
  ) {}

  // Gives a scope a bank account after checking the bank account, site and app; commerce holds the bank account for it
  async create(orgId: string, dto: CreatePayoutChannelDto): Promise<CreateResponseDto<PayoutChannelDto>> {
    const bankAccount = await this.legalEntityPartiesService.findBankAccountForPayout(dto.bankAccountId);
    if (dto.siteId) await this.assertSiteInLegalEntity(bankAccount.legalEntityId, dto.siteId);
    if (dto.appId) await this.assertAppScope(orgId, dto);
    return this.legalEntityPartiesService.payoutChannelsCreate(dto);
  }

  // Moves a channel to another bank account of the same legal entity, moving its hold with it
  async update(id: string, dto: UpdatePayoutChannelDto): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.payoutChannelsUpdate(id, dto.bankAccountId);
  }

  // Switches one of the channel's bank account's payout accounts on or off
  async switchAccount(
    id: string,
    payoutAccountId: string,
    dto: SwitchPayoutChannelAccountDto,
  ): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.payoutChannelsSwitchAccount(id, payoutAccountId, dto.switchedOn);
  }

  // Lists a legal entity's payout channels; RLS hides another organization's legal entity, so it reads as missing
  async list(legalEntityId: string): Promise<PayoutChannelDto[]> {
    const legalEntity = await this.legalEntityRepository.findById(legalEntityId);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');
    return this.legalEntityPartiesService.payoutChannelsList(legalEntityId);
  }

  // Removes a payout channel and its hold on the bank account
  async delete(id: string): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.payoutChannelsDelete(id);
  }

  // Rejects a site that is missing, as RLS hides other organizations', or run by a different legal entity
  private async assertSiteInLegalEntity(legalEntityId: string, siteId: string): Promise<void> {
    const site = await this.siteRepository.findById(siteId);
    if (!site || site.legalEntityId !== legalEntityId) {
      throw new BadRequestException({
        label: 'Invalid Site',
        detail: 'The site does not exist or is not operated by this legal entity.',
        errors: [{ field: 'siteId', message: 'Unknown site' }],
      });
    }
  }

  // Rejects an app outside the organization, or one on anything but the APP channel
  private async assertAppScope(orgId: string, dto: CreatePayoutChannelDto): Promise<void> {
    if (dto.channel !== PaymentChannelTypeValues.APP) {
      throw new BadRequestException({
        label: 'Invalid App Scope',
        detail: `An app only takes payments through the ${PaymentChannelTypeValues.APP} channel.`,
        errors: [{ field: 'channel', message: 'Must be APP when an app is set' }],
      });
    }
    const app = await this.appRepository.findByIdInOrg(dto.appId as string, orgId);
    if (!app) {
      throw new BadRequestException({
        label: 'Invalid App',
        detail: 'The app does not exist or belongs to a different organization.',
        errors: [{ field: 'appId', message: 'Unknown app' }],
      });
    }
  }
}
