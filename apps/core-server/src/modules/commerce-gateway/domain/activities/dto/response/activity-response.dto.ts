import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  COMMERCE_ACTIVITY_FEATURES,
  COMMERCE_ACTIVITY_SUBJECT_TYPES,
  type CommerceActivityFeature,
  type CommerceActivitySubjectType,
} from '@vritti/commerce-activities';
import {
  ACTIVITY_ACTOR_TYPES,
  ACTIVITY_PLATFORMS,
  type ActivityActorType,
  type ActivityPlatform,
  type ActivityValue,
} from '@vritti/platform/activity';

export class ActivityActorResponseDto {
  @ApiProperty({
    description:
      'USER when a person did it (on the web, the mobile app or through an AI client), APP when an app did it on its own credential, SYSTEM when it happened on its own',
    enum: ACTIVITY_ACTOR_TYPES,
  })
  type: ActivityActorType;

  @ApiPropertyOptional({ description: 'The user or app who did it; null for the system', type: String, nullable: true })
  id: string | null;

  @ApiPropertyOptional({
    description: "The user's or app's name; null for the system, a user no longer in the organization or a removed app",
    type: String,
    nullable: true,
  })
  name: string | null;
}

export class ActivityChangeResponseDto {
  @ApiProperty({ description: 'The field that changed' })
  field: string;

  @ApiPropertyOptional({
    description: 'Its value before: text, a number, a date (YYYY-MM-DD), or { id, name } for a reference',
    nullable: true,
  })
  from: ActivityValue;

  @ApiPropertyOptional({ description: 'Its value after, in the same form', nullable: true })
  to: ActivityValue;
}

export class ActivitySubjectResponseDto {
  @ApiProperty({ description: 'The type of record the activity is about', enum: COMMERCE_ACTIVITY_SUBJECT_TYPES })
  type: CommerceActivitySubjectType;

  @ApiProperty({ description: 'The record the activity is about' })
  id: string;

  @ApiProperty({ description: "The record's name when the activity happened (e.g. PUR-202612-0016, Kilogram (kg))" })
  name: string;

  @ApiProperty({ description: 'The feature the record belongs to', enum: COMMERCE_ACTIVITY_FEATURES })
  feature: CommerceActivityFeature;
}

export class ActivityResponseDto {
  @ApiProperty({ description: 'Activity ID' })
  id: string;

  @ApiProperty({ description: 'The record the activity is about', type: ActivitySubjectResponseDto })
  subject: ActivitySubjectResponseDto;

  @ApiProperty({ description: "What was done, as '<record type>.<verb>' (e.g. purchase.items_added)" })
  action: string;

  @ApiProperty({ description: "The action's details, shaped by the action", type: Object })
  params: Record<string, unknown>;

  @ApiProperty({ description: 'Who did it', type: ActivityActorResponseDto })
  actor: ActivityActorResponseDto;

  @ApiPropertyOptional({
    description:
      'The platform it came through: WEB, MOBILE or AI for a user, GRAPHQL or HTTP for an app; null for the system and for activities recorded before platforms were kept',
    enum: ACTIVITY_PLATFORMS,
    nullable: true,
  })
  platform: ActivityPlatform | null;

  @ApiProperty({
    description: 'The fields an edit changed, empty for other activities',
    type: [ActivityChangeResponseDto],
  })
  changes: ActivityChangeResponseDto[];

  @ApiProperty({ description: 'When it happened (ISO 8601)' })
  createdAt: string;
}

export class ActivityPageResponseDto {
  @ApiProperty({ description: 'The page of activities, the newest first', type: [ActivityResponseDto] })
  activities: ActivityResponseDto[];

  @ApiProperty({ description: 'Whether older activities follow (past the window too, for a next page)' })
  hasMore: boolean;
}
