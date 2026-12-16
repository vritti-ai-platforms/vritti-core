import { StockTransfersDomainModule } from '@domain/stock-transfers/stock-transfers.module';
import { Module } from '@nestjs/common';
import { PoStockTransferIssuesController } from './issues/po-stock-transfer-issues.controller';
import { PoStockTransferItemsController } from './items/po-stock-transfer-items.controller';
import { PoStockTransferReceiptsController } from './receipts/po-stock-transfer-receipts.controller';
import { PoStockTransfersRootController } from './root/po-stock-transfers-root.controller';
import { PoStockTransfersRootService } from './root/services/po-stock-transfers-root.service';

@Module({
  imports: [StockTransfersDomainModule],
  controllers: [
    PoStockTransfersRootController,
    PoStockTransferItemsController,
    PoStockTransferIssuesController,
    PoStockTransferReceiptsController,
  ],
  providers: [
    // Root
    PoStockTransfersRootService,
  ],
})
export class PoStockTransfersModule {}
