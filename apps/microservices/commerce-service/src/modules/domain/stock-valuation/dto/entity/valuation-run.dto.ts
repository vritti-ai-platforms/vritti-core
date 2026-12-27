import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { ValuationRun, ValuationRunMethod } from '@/db/schema';

export class ValuationRunDto {
  id: string;
  siteId: string;
  method: ValuationRunMethod;
  itemCount: number;
  // What the books hold the stock at, what the run's method values it at, and the second less the first
  bookValue: CurrencyAmountDto;
  runValue: CurrencyAmountDto;
  difference: CurrencyAmountDto;
  runBy: string;
  createdAt: Date;

  static from(run: ValuationRun): ValuationRunDto {
    const dto = new ValuationRunDto();
    dto.id = run.id;
    dto.siteId = run.siteId;
    dto.method = run.method;
    dto.itemCount = run.itemCount;
    dto.bookValue = CurrencyAmountDto.from(run.bookValue, run.currencyCode);
    dto.runValue = CurrencyAmountDto.from(run.runValue, run.currencyCode);
    dto.difference = CurrencyAmountDto.from(run.runValue - run.bookValue, run.currencyCode);
    dto.runBy = run.runBy;
    dto.createdAt = run.createdAt;
    return dto;
  }
}
