import { Injectable, Logger } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ValuationSettingsDto } from '../dto/entity/valuation-settings.dto';
import type { UpdateValuationSettingsDto } from '../dto/request/update-valuation-settings.dto';
import { ValuationSettingsDomainRepository } from '../repositories/valuation-settings.repository';

// How a legal entity values its stock: the price control its sites' new items start with, and whether it reports
// first in, first out
@Injectable()
export class ValuationSettingsDomainService {
  private readonly logger = new Logger(ValuationSettingsDomainService.name);

  constructor(private readonly repository: ValuationSettingsDomainRepository) {}

  // Saves a legal entity's valuation settings
  async update(
    dto: UpdateValuationSettingsDto,
    by: { legalEntityId: string; userId: string },
  ): Promise<SuccessResponseDto> {
    await this.repository.save({
      legalEntityId: by.legalEntityId,
      defaultPriceControl: dto.defaultPriceControl,
      reportsFifo: dto.reportsFifo,
      updatedBy: by.userId,
    });
    this.logger.log(`Updated valuation settings of legal entity ${by.legalEntityId}`);
    return { success: true, message: 'Stock valuation settings updated successfully.' };
  }

  // Returns a legal entity's valuation settings
  async find(legalEntityId: string): Promise<ValuationSettingsDto> {
    return ValuationSettingsDto.from(await this.repository.findByLegalEntity(legalEntityId));
  }
}
