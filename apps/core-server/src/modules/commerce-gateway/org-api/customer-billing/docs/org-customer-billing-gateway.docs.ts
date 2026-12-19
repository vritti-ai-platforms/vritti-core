import { IntercompanyBalanceResponseDto } from '@commerce/customer-billing/dto/response/intercompany-balance-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

export function ApiFindIntercompanyBalances() {
  return applyDecorators(
    ApiOperation({
      summary: 'List intercompany balances',
      description:
        "Returns, for each pair of the organization's legal entities and each currency, what the invoices between them came to, what credit notes took back, what was settled and what the buyer still owes the seller.",
    }),
    ApiResponse({ status: 200, description: 'Balances retrieved.', type: [IntercompanyBalanceResponseDto] }),
  );
}
