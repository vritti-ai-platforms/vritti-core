import { SupplierSourcingRulesTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-sourcing-rules-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

const SUPPLIER_PARAM = ApiParam({ name: 'id', description: 'Supplier ID' });

export function ApiFindPoSupplierSourcingRulesTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's sourcing rules at a site",
      description:
        "Returns one page of the sourcing rules that name the supplier at the site its site context names (none until one is named), each with its item, rule and validity on the asOf context day (today without one), by the user's saved table state. Read-only: the sites maintain their sourcing rules.",
    }),
    SUPPLIER_PARAM,
    ApiResponse({ status: 200, type: SupplierSourcingRulesTableResponseDto }),
  );
}
