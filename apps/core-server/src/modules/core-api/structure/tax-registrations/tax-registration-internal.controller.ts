import { CreateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/create-tax-registration.dto';
import { UpdateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/update-tax-registration.dto';
import type { TaxRegistrationResponseDto } from '@commerce/tax-registrations/dto/response/tax-registration-response.dto';
import type { TaxRegistrationsPageResponseDto } from '@commerce/tax-registrations/dto/response/tax-registrations-page-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';
import {
  ApiCreateTaxRegistrationInternal,
  ApiDeleteTaxRegistrationInternal,
  ApiListTaxRegistrationsInternal,
  ApiTableByLegalEntityTaxRegistrationsInternal,
  ApiUpdateTaxRegistrationInternal,
} from './docs/tax-registration-internal.docs';
import { TaxRegistrationService } from './services/tax-registration-api.service';

// The cloud-facing surface.
@ApiTags('Internal - Tax Registrations')
@Require(AuthType.Cloud)
@Controller('tax-registrations/internal')
export class TaxRegistrationInternalController {
  private readonly logger = new Logger(TaxRegistrationInternalController.name);

  constructor(private readonly service: TaxRegistrationService) {}

  // Cloud's data table for one legal entity: it holds the view state and sends it serialized, core resolves the page
  @Post('legal-entity/:legalEntityId/table')
  @HttpCode(HttpStatus.OK)
  @ApiTableByLegalEntityTaxRegistrationsInternal()
  tableByLegalEntity(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Body() page: InternalTablePageDto,
  ): Promise<TaxRegistrationsPageResponseDto> {
    this.logger.log(`POST /tax-registrations/internal/legal-entity/${legalEntityId}/table`);
    return this.service.findForTablePage(legalEntityId, page);
  }

  // Lists a legal entity's tax registrations
  @Get('legal-entity/:legalEntityId')
  @ApiListTaxRegistrationsInternal()
  list(@Param('legalEntityId', ParseUUIDPipe) legalEntityId: string): Promise<TaxRegistrationResponseDto[]> {
    this.logger.log(`GET /tax-registrations/internal/legal-entity/${legalEntityId}`);
    return this.service.listByLegalEntity(legalEntityId);
  }

  // Adds a tax registration to a legal entity
  @Post('legal-entity/:legalEntityId')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateTaxRegistrationInternal()
  create(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Body() dto: CreateTaxRegistrationDto,
  ): Promise<CreateResponseDto<TaxRegistrationResponseDto>> {
    this.logger.log(`POST /tax-registrations/internal/legal-entity/${legalEntityId} — ${dto.registrationNumber}`);
    return this.service.create(legalEntityId, dto);
  }

  // Updates one of a legal entity's tax registrations; another legal entity's reads as missing
  @Patch('legal-entity/:legalEntityId/:id')
  @ApiUpdateTaxRegistrationInternal()
  update(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTaxRegistrationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /tax-registrations/internal/legal-entity/${legalEntityId}/${id}`);
    return this.service.update(legalEntityId, id, dto);
  }

  // Removes one of a legal entity's tax registrations; another legal entity's reads as missing
  @Delete('legal-entity/:legalEntityId/:id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteTaxRegistrationInternal()
  delete(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /tax-registrations/internal/legal-entity/${legalEntityId}/${id}`);
    return this.service.deleteForLegalEntity(legalEntityId, id);
  }
}
