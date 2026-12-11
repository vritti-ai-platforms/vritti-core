import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSourcingRulesRequiredDto {
  @ApiProperty({
    description:
      "Buy the item at the site only through its sourcing rules, whatever the site's own rule says; false " +
      "leaves it to the site's rule",
  })
  @IsBoolean()
  required: boolean;
}
