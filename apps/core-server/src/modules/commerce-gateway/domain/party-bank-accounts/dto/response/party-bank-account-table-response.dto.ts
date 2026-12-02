import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PartyBankAccountRowResponseDto } from './party-bank-account-row-response.dto';

export class PartyBankAccountTableResponseDto extends TableResponseDto<PartyBankAccountRowResponseDto> {
  @ApiProperty({ type: [PartyBankAccountRowResponseDto] })
  declare result: PartyBankAccountRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty()
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
