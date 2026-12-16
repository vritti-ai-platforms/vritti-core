import { ApiProperty } from '@nestjs/swagger';
import { ParkedEventDto } from '../entity/parked-event.dto';

export class ParkedEventsPageResponseDto {
  @ApiProperty({ type: [ParkedEventDto] })
  result: ParkedEventDto[];

  @ApiProperty({ description: 'Parked events matching the filters and search, across every page', example: 3 })
  count: number;
}
