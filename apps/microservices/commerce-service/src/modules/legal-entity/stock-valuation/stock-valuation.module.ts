import { StockValuationDomainModule } from '@domain/stock-valuation/stock-valuation.module';
import { Module } from '@nestjs/common';
import { LeStockValuationService } from './services/stock-valuation.service';
import { LeStockValuationController } from './stock-valuation.controller';

@Module({
  imports: [StockValuationDomainModule],
  controllers: [LeStockValuationController],
  providers: [LeStockValuationService],
})
export class LeStockValuationModule {}
