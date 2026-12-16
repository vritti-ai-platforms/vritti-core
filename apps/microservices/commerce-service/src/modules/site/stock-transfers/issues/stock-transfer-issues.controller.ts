import type { StockTransferIssueDto } from '@domain/stock-transfers/dto/entity/stock-transfer-issue.dto';
import type { StockTransferIssuePlanDto } from '@domain/stock-transfers/dto/entity/stock-transfer-issue-plan.dto';
import type { StockTransferIssueRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-issue-row.dto';
import { CreateStockTransferIssueDto } from '@domain/stock-transfers/dto/request/create-stock-transfer-issue.dto';
import { ReverseStockTransferIssueDto } from '@domain/stock-transfers/dto/request/reverse-stock-transfer-issue.dto';
import { StockTransferIssuePlanQueryDto } from '@domain/stock-transfers/dto/request/stock-transfer-issue-plan-query.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { type CreatedStockTransferIssue, StockTransferIssuesService } from './services/stock-transfer-issues.service';

@Controller()
export class StockTransferIssuesController {
  private readonly logger = new Logger(StockTransferIssuesController.name);

  constructor(private readonly service: StockTransferIssuesService) {}

  // Issues stock of a requested transfer from the supplying site
  @MessagePattern({ cmd: 'site.stockTransfers.issues.create' })
  create(
    @Payload() dto: CreateStockTransferIssueDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<CreateResponseDto<CreatedStockTransferIssue>> {
    this.logger.log(`site.stockTransfers.issues.create — id: ${dto.id}, lines: ${dto.lines.length}`);
    return this.service.create(dto, headers, leCurrencyCode as CurrencyCode);
  }

  // Takes back an issue nothing of which has arrived
  @MessagePattern({ cmd: 'site.stockTransfers.issues.reverse' })
  reverse(
    @Payload() dto: ReverseStockTransferIssueDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.issues.reverse — issue: ${dto.issueId}`);
    return this.service.reverse(dto, headers);
  }

  // Returns one issue with its lines
  @MessagePattern({ cmd: 'site.stockTransfers.issues.findById' })
  findById(@Payload() data: { issueId: string }): Promise<StockTransferIssueDto> {
    this.logger.log(`site.stockTransfers.issues.findById — issue: ${data.issueId}`);
    return this.service.findById(data.issueId);
  }

  // Returns one page of a transfer's issues
  @MessagePattern({ cmd: 'site.stockTransfers.issues.table' })
  table(@Payload() data: { id: string } & TableState): Promise<{ result: StockTransferIssueRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`site.stockTransfers.issues.table — id: ${id}`);
    return this.service.findForTable(id, state);
  }

  // Proposes how to issue what is left of each item, earliest expiry first
  @MessagePattern({ cmd: 'site.stockTransfers.issues.findPlan' })
  findPlan(
    @Payload() dto: StockTransferIssuePlanQueryDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<StockTransferIssuePlanDto> {
    this.logger.log(`site.stockTransfers.issues.findPlan — id: ${dto.id}`);
    return this.service.findPlan(dto, headers.siteId, leCurrencyCode as CurrencyCode);
  }
}
