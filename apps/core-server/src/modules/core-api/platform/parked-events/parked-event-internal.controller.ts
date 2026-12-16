import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';
import {
  ApiDeleteParkedEventInternal,
  ApiFindForTableParkedEventsInternal,
  ApiFindParkedEventByIdInternal,
  ApiFindParkedEventsCountInternal,
  ApiReplayParkedEventInternal,
} from './docs/parked-event-internal.docs';
import type { ParkedEventDetailDto } from './dto/entity/parked-event-detail.dto';
import type { ParkedEventsCountResponseDto } from './dto/response/parked-events-count-response.dto';
import type { ParkedEventsPageResponseDto } from './dto/response/parked-events-page-response.dto';
import { ParkedEventService } from './services/parked-event.service';

@ApiTags('Platform - Parked Events (internal)')
@Require(AuthType.Cloud)
@Controller('parked-events/internal')
export class ParkedEventInternalController {
  private readonly logger = new Logger(ParkedEventInternalController.name);

  constructor(private readonly parkedEventService: ParkedEventService) {}

  // Republishes a parked event to its original subject and removes the parked record
  @Post(':seq/replay')
  @HttpCode(HttpStatus.OK)
  @ApiReplayParkedEventInternal()
  replay(@Param('seq', ParseIntPipe) seq: number): Promise<SuccessResponseDto> {
    this.logger.log(`POST /parked-events/internal/${seq}/replay`);
    return this.parkedEventService.replay(seq);
  }

  // Finds one parked event with its original body
  @Get(':seq')
  @ApiFindParkedEventByIdInternal()
  findById(@Param('seq', ParseIntPipe) seq: number): Promise<ParkedEventDetailDto> {
    this.logger.log(`GET /parked-events/internal/${seq}`);
    return this.parkedEventService.findById(seq);
  }

  // Resolves one table page from the page request cloud sends for the view state it holds
  @Post('table')
  @HttpCode(HttpStatus.OK)
  @ApiFindForTableParkedEventsInternal()
  findForTable(@Body() page: InternalTablePageDto): Promise<ParkedEventsPageResponseDto> {
    this.logger.log('POST /parked-events/internal/table');
    return this.parkedEventService.findForTable(page);
  }

  // Counts the parked events the deployment holds
  @Get('count')
  @ApiFindParkedEventsCountInternal()
  findCount(): Promise<ParkedEventsCountResponseDto> {
    this.logger.log('GET /parked-events/internal/count');
    return this.parkedEventService.findCount();
  }

  // Dismisses a parked event without replaying it
  @Delete(':seq')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteParkedEventInternal()
  delete(@Param('seq', ParseIntPipe) seq: number): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /parked-events/internal/${seq}`);
    return this.parkedEventService.delete(seq);
  }
}
