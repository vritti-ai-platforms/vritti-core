import { IsUUID } from 'class-validator';

export class ProviderAssignmentIdDto {
  @IsUUID()
  id: string;
}
