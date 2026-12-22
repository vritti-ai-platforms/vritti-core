import { ApiProperty } from '@nestjs/swagger';
import type { ActivityChange } from '@vritti/platform/activity';
import { type UserProfileChange, type UserProfileChangeType, userProfileChangeTypeEnum } from '@/db/schema';

export class UserProfileChangeFieldDto {
  @ApiProperty({ description: 'The field that changed', enum: ['fullName', 'email'] })
  field: string;

  @ApiProperty({ description: 'Its value before; null when the record starts here', type: String, nullable: true })
  from: string | null;

  @ApiProperty({ description: 'Its value after', type: String, nullable: true })
  to: string | null;
}

export class UserProfileChangeDto {
  @ApiProperty({ description: 'Change ID' })
  id: string;

  @ApiProperty({
    description:
      'CREATED when the user was invited, UPDATED when an admin changed the name or email, BASELINE for the values a user already had when the history began',
    enum: userProfileChangeTypeEnum.enumValues,
  })
  type: UserProfileChangeType;

  @ApiProperty({
    description: 'The fields that changed, from their old value to their new one',
    type: [UserProfileChangeFieldDto],
  })
  changes: ActivityChange[];

  @ApiProperty({ description: 'When it changed (ISO 8601)' })
  createdAt: string;

  // Shapes a recorded change to a user's name or email
  static from(row: UserProfileChange): UserProfileChangeDto {
    const dto = new UserProfileChangeDto();
    dto.id = row.id;
    dto.type = row.type;
    dto.changes = row.changes;
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}
