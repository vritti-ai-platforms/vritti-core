import { IsUUID } from 'class-validator';

export class ProviderAccountIdDto {
  @IsUUID()
  id: string;
}
