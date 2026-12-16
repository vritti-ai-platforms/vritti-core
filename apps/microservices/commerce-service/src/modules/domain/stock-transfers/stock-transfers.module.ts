import { Module } from '@nestjs/common';
import { StockTransferIssueLinesDomainRepository } from './repositories/stock-transfer-issue-lines.repository';
import { StockTransferIssuesDomainRepository } from './repositories/stock-transfer-issues.repository';
import { StockTransferItemsDomainRepository } from './repositories/stock-transfer-items.repository';
import { StockTransferReceiptLinesDomainRepository } from './repositories/stock-transfer-receipt-lines.repository';
import { StockTransferReceiptsDomainRepository } from './repositories/stock-transfer-receipts.repository';
import { StockTransfersDomainRepository } from './repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from './services/stock-transfer-issues.service';
import { StockTransferItemsDomainService } from './services/stock-transfer-items.service';
import { StockTransferReceiptsDomainService } from './services/stock-transfer-receipts.service';
import { StockTransfersDomainService } from './services/stock-transfers.service';

@Module({
  providers: [
    StockTransfersDomainRepository,
    StockTransferItemsDomainRepository,
    StockTransferIssuesDomainRepository,
    StockTransferIssueLinesDomainRepository,
    StockTransferReceiptsDomainRepository,
    StockTransferReceiptLinesDomainRepository,
    StockTransfersDomainService,
    StockTransferItemsDomainService,
    StockTransferIssuesDomainService,
    StockTransferReceiptsDomainService,
  ],
  exports: [
    StockTransfersDomainService,
    StockTransfersDomainRepository,
    StockTransferItemsDomainService,
    StockTransferIssuesDomainService,
    StockTransferReceiptsDomainService,
  ],
})
export class StockTransfersDomainModule {}
