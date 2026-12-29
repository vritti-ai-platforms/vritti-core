import { AddSupplierDeliveryCostDto } from '@commerce/supplier-delivery-costs/dto/request/add-supplier-delivery-cost.dto';
import { UpdateSupplierDeliveryCostDto } from '@commerce/supplier-delivery-costs/dto/request/update-supplier-delivery-cost.dto';
import { SupplierDeliveryCostTableResponseDto } from '@commerce/supplier-delivery-costs/dto/response/supplier-delivery-cost-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiAddPoSupplierDeliveryCost() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a supplier delivery cost',
      description:
        "Adds freight, insurance or customs the purchasing organization agreed with the supplier (SAP's planned delivery costs): a fixed amount on each line or once for the whole order, an amount per quantity of a unit, per gross weight, per net weight or per volume, or a percentage of the goods, with optional breaks, for everything ordered from the supplier or for one of its items, from a day on in one order currency. The same cost already running ends the day before. Purchase orders to the supplier copy the costs in force on their order date.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: AddSupplierDeliveryCostDto }),
    ApiResponse({ status: 201, description: 'Delivery cost added; data holds its id.' }),
    ApiResponse({
      status: 400,
      description:
        "What was entered does not fit how the cost is charged, the currency is not an order currency of the supplier, or the item is not the supplier's.",
    }),
    ApiResponse({ status: 404, description: 'The purchasing organization does not order from the supplier.' }),
    ApiResponse({ status: 409, description: 'The same cost already starts on or after the day.' }),
  );
}

export function ApiUpdatePoSupplierDeliveryCost() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a supplier delivery cost',
      description:
        'Changes the amount or percentage, the unit, whether a fixed amount is for the whole order, the breaks, who is paid and the last day. What the cost is for, how it is charged, its currency and its first day stay.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'costId', description: 'Delivery cost ID' }),
    ApiBody({ type: UpdateSupplierDeliveryCostDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'What was entered does not fit how the cost is charged.' }),
    ApiResponse({ status: 404, description: 'Delivery cost not found.' }),
    ApiResponse({ status: 409, description: 'The new last day overlaps the same cost starting later.' }),
  );
}

export function ApiFindPoSupplierDeliveryCostsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's delivery costs",
      description:
        "Returns one page of the freight, insurance and customs agreed with the supplier in the purchasing organization, newest first, each with its breaks, by the user's saved table state.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: SupplierDeliveryCostTableResponseDto }),
  );
}

export function ApiDeletePoSupplierDeliveryCost() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a supplier delivery cost',
      description: 'Deletes the cost. Purchase orders that copied it keep their copy.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'costId', description: 'Delivery cost ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Delivery cost not found.' }),
  );
}
