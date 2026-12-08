import { SupplierQuotationTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

export function ApiFindPoSupplierQuotationsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's quotations",
      description:
        "Returns one page of the supplier's quotations to the purchasing organization, newest first unless the user's saved table state sorts them.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: SupplierQuotationTableResponseDto }),
  );
}
