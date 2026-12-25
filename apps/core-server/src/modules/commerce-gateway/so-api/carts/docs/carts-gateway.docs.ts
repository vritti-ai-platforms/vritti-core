import { AddCartLineDto, OpenCartDto, UpdateCartLineDto } from '@commerce/carts/dto/request/cart.dto';
import { CartCountsResponseDto } from '@commerce/carts/dto/response/cart-counts-response.dto';
import { CartLinesResponseDto, CartLineTableResponseDto } from '@commerce/carts/dto/response/cart-line-response.dto';
import { CartResponseDto } from '@commerce/carts/dto/response/cart-response.dto';
import { CartTableResponseDto } from '@commerce/carts/dto/response/cart-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

const ID = { name: 'id', description: 'Cart ID' };
const VARIANT_ID = { name: 'offeringVariantId', description: 'The product on the line' };

export function ApiOpenCart() {
  return applyDecorators(
    ApiOperation({
      summary: 'Open a cart for a customer',
      description: 'A customer holds one cart per channel of the sales organization; an existing one is handed back.',
    }),
    ApiBody({ type: OpenCartDto }),
    ApiResponse({ status: 201, description: 'Opened.' }),
    ApiResponse({ status: 400, description: 'Not a channel of this sales organization.' }),
  );
}

export function ApiAddCartLine() {
  return applyDecorators(
    ApiOperation({ summary: 'Add a product to a cart' }),
    ApiParam(ID),
    ApiBody({ type: AddCartLineDto }),
    ApiResponse({ status: 200, type: CartLinesResponseDto }),
    ApiResponse({ status: 404, description: 'Cart not found.' }),
  );
}

export function ApiUpdateCartLine() {
  return applyDecorators(
    ApiOperation({ summary: 'Set how many of a product a cart holds' }),
    ApiParam(ID),
    ApiParam(VARIANT_ID),
    ApiBody({ type: UpdateCartLineDto }),
    ApiResponse({ status: 200, type: CartLinesResponseDto }),
    ApiResponse({ status: 404, description: 'Cart or line not found.' }),
  );
}

export function ApiFindCartById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a cart' }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: CartResponseDto }),
    ApiResponse({ status: 404, description: 'Cart not found.' }),
  );
}

export function ApiGetCartsTable() {
  return applyDecorators(
    ApiOperation({ summary: "List the sales organization's carts for the data table" }),
    ApiResponse({ status: 200, type: CartTableResponseDto }),
  );
}

export function ApiGetCartLinesTable() {
  return applyDecorators(
    ApiOperation({ summary: "List a cart's lines for the data table" }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: CartLineTableResponseDto }),
  );
}

export function ApiFindCartCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a cart's lines",
      description: "One count per tab of the cart's detail page, so each tab can show how many rows it lists.",
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: CartCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Cart not found.' }),
  );
}

export function ApiFindCartLines() {
  return applyDecorators(
    ApiOperation({ summary: "Get a cart's lines and subtotal" }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: CartLinesResponseDto }),
    ApiResponse({ status: 404, description: 'Cart not found.' }),
  );
}

export function ApiDeleteCart() {
  return applyDecorators(
    ApiOperation({ summary: 'Close a cart with its lines' }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Closed.' }),
    ApiResponse({ status: 404, description: 'Cart not found.' }),
  );
}

export function ApiRemoveCartLine() {
  return applyDecorators(
    ApiOperation({ summary: 'Take a product out of a cart' }),
    ApiParam(ID),
    ApiParam(VARIANT_ID),
    ApiResponse({ status: 200, type: CartLinesResponseDto }),
    ApiResponse({ status: 404, description: 'Cart or line not found.' }),
  );
}
