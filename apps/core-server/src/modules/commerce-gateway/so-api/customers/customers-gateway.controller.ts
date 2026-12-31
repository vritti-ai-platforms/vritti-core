import {
  CreateCustomerDto,
  SetCustomerBlockedDto,
  UpdateCustomerDto,
} from '@commerce/customers/dto/request/customer.dto';
import type {
  CustomerCreateResponseDto,
  CustomerResponseDto,
  CustomerTableResponseDto,
} from '@commerce/customers/dto/response/customer-response.dto';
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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SO_CUSTOMERS } from '@vritti/commerce-permissions/customers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { SalesOrgId } from '@/security/decorators';
import {
  ApiCreateCustomer,
  ApiDeleteCustomer,
  ApiFindByIdCustomer,
  ApiGetTableCustomer,
  ApiSetCustomerBlocked,
  ApiUpdateCustomer,
} from './docs/customers-gateway.docs';
import { SoCustomersGatewayService } from './services/customers-gateway.service';

@ApiTags('Commerce - Sales Org Customers')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SO_CUSTOMERS.featureCode)
@Controller('so/customers')
export class SoCustomersGatewayController {
  private readonly logger = new Logger(SoCustomersGatewayController.name);

  constructor(private readonly service: SoCustomersGatewayService) {}

  // Make a person or a company a customer
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(SO_CUSTOMERS.add)
  @ApiCreateCustomer()
  create(
    @SalesOrgId() salesOrgId: string,
    @Body() dto: CreateCustomerDto,
  ): Promise<CreateResponseDto<CustomerCreateResponseDto>> {
    this.logger.log('POST /commerce-api/so/customers');
    return this.service.create(salesOrgId, dto);
  }

  // Change the terms a customer is sold to on
  @Patch(':id')
  @RequirePermission(SO_CUSTOMERS.edit)
  @ApiUpdateCustomer()
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateCustomerDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/customers/${id}`);
    return this.service.update(id, dto);
  }

  // Stop or resume selling to a customer
  @Patch(':id/blocked')
  @RequirePermission(SO_CUSTOMERS.block)
  @ApiSetCustomerBlocked()
  setBlocked(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetCustomerBlockedDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/customers/${id}/blocked`);
    return this.service.setBlocked(id, dto);
  }

  // Customers table
  @Get('table')
  @RequirePermission(SO_CUSTOMERS.view)
  @ApiGetTableCustomer()
  getTable(@SalesOrgId() salesOrgId: string, @UserId() userId: string): Promise<CustomerTableResponseDto> {
    this.logger.log('GET /commerce-api/so/customers/table');
    return this.service.findForTable(salesOrgId, userId);
  }

  // Get a customer
  @Get(':id')
  @RequirePermission(SO_CUSTOMERS.view)
  @ApiFindByIdCustomer()
  findById(
    @SalesOrgId() salesOrgId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CustomerResponseDto> {
    this.logger.log(`GET /commerce-api/so/customers/${id}`);
    return this.service.findById(salesOrgId, id);
  }

  // Remove a customer
  @Delete(':id')
  @RequirePermission(SO_CUSTOMERS.delete)
  @ApiDeleteCustomer()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/so/customers/${id}`);
    return this.service.delete(id);
  }
}
