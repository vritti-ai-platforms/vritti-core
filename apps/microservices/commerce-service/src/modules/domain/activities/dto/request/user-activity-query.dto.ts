import { IsUUID } from 'class-validator';

export class UserActivityQueryDto {
  @IsUUID()
  userId: string;
}
