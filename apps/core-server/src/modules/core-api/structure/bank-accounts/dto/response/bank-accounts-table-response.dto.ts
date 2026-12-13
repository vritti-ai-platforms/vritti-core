import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { BankAccountResponseDto } from './bank-account-response.dto';

export class BankAccountsTableResponseDto extends TableResponseDto<BankAccountResponseDto> {
  @ApiProperty({ type: [BankAccountResponseDto] })
  declare result: BankAccountResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
