import {
  CreateCustomerDto,
  SetCustomerBlockedDto,
  UpdateCustomerDto,
} from '@commerce/customers/dto/request/customer.dto';
import { CustomerResponseDto, CustomerTableResponseDto } from '@commerce/customers/dto/response/customer-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

export function ApiCreateCustomer() {
  return applyDecorators(
    ApiOperation({
      summary: 'Make a person or a company a customer',
      description:
        'The customer is of the sales organization through one of its channels, with the payment term and tax liability it is sold to on. A person or company is a customer once per channel.',
    }),
    ApiBody({ type: CreateCustomerDto }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse({
      status: 400,
      description: 'A channel the sales organization does not sell through, or invalid input.',
    }),
    ApiResponse({ status: 409, description: 'Already a customer through this channel.' }),
  );
}

export function ApiUpdateCustomer() {
  return applyDecorators(
    ApiOperation({ summary: 'Change the terms a customer is sold to on' }),
    ApiParam({ name: 'id', description: 'Customer ID' }),
    ApiBody({ type: UpdateCustomerDto }),
    ApiResponse({ status: 200, description: 'Updated.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiSetCustomerBlocked() {
  return applyDecorators(
    ApiOperation({
      summary: 'Stop or resume selling to a customer',
      description: 'Blocking takes the reason. A blocked customer cannot check out or be put on a new order.',
    }),
    ApiParam({ name: 'id', description: 'Customer ID' }),
    ApiBody({ type: SetCustomerBlockedDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Blocking without a reason.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiFindByIdCustomer() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a customer' }),
    ApiParam({ name: 'id', description: 'Customer ID' }),
    ApiResponse({ status: 200, type: CustomerResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiGetTableCustomer() {
  return applyDecorators(
    ApiOperation({ summary: 'Customers table' }),
    ApiResponse({ status: 200, type: CustomerTableResponseDto }),
  );
}

export function ApiDeleteCustomer() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a customer',
      description: 'Refused once the customer has an order through the channel.',
    }),
    ApiParam({ name: 'id', description: 'Customer ID' }),
    ApiResponse({ status: 200, description: 'Removed.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
    ApiResponse({ status: 409, description: 'The customer has orders.' }),
  );
}
