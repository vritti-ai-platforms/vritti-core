import { Module } from '@nestjs/common';
import { ParkedEventInternalController } from './parked-events/parked-event-internal.controller';
import { ParkedEventService } from './parked-events/services/parked-event.service';

@Module({
  controllers: [ParkedEventInternalController],
  providers: [ParkedEventService],
})
export class PlatformApiModule {}
