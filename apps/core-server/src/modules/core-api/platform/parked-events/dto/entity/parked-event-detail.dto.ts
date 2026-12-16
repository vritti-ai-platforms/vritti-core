import { ApiProperty } from '@nestjs/swagger';
import { ParkedEventDto, type ParkedEventRecord } from './parked-event.dto';

export class ParkedEventDetailDto extends ParkedEventDto {
  @ApiProperty({
    description: 'The original event envelope, parsed as JSON, or the raw string when it is not JSON',
    oneOf: [{ type: 'object', additionalProperties: true }, { type: 'string' }],
  })
  body: unknown;

  // Creates a DTO from a parked record, with the original event body
  static from(record: ParkedEventRecord): ParkedEventDetailDto {
    const dto = Object.assign(new ParkedEventDetailDto(), ParkedEventDto.from(record));
    dto.body = ParkedEventDetailDto.parseBody(record.body);
    return dto;
  }

  // Parses the original envelope, keeping the raw string when it is not JSON
  private static parseBody(body: string): unknown {
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }
}
