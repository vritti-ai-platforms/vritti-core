import { UserProfileChangeDto } from '@domain/user/dto/entity/user-profile-change.dto';
import { CreateUserInternalDto } from '@domain/user/dto/request/create-user-internal.dto';
import { UpdateUserInternalDto } from '@domain/user/dto/request/update-user-internal.dto';
import { UsersTableResponseDto } from '@domain/user/dto/response/users-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';
import { MobileLookupResponseDto } from '../../auth/root/dto/response/mobile-lookup-response.dto';

export function ApiGetOrganizationsByEmail() {
  return applyDecorators(
    ApiOperation({
      summary: 'Lookup organizations by email',
      description:
        'Returns all organizations associated with the given email address. Public endpoint used by the mobile app before login.',
    }),
    ApiQuery({ name: 'email', description: 'User email address', required: true }),
    ApiResponse({ status: 200, description: 'Organizations retrieved successfully.', type: MobileLookupResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid email address or no account found for the given email.' }),
  );
}

export function ApiCreateUser() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create or update user from cloud',
      description:
        'Receives a user creation event from cloud-server and upserts the user in the nexus database. Idempotent — safe to call multiple times for the same externalId.',
    }),
    ApiBody({ type: CreateUserInternalDto }),
    ApiResponse({ status: 201, description: 'User created or updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid input data or validation error.' }),
  );
}

export function ApiGetUsers() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get portal users by org',
      description:
        "Returns one page of the organization's portal users from the page request (filters, search, sort, pagination) cloud-server sends for the view state it holds. Protected by request signature.",
    }),
    ApiBody({ type: InternalTablePageDto }),
    ApiResponse({ status: 200, description: 'Users retrieved successfully.', type: UsersTableResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid table page request.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiUpdateUser() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update portal user',
      description:
        'Updates a portal user’s email, name, status, locale, timezone or phone. Protected by request signature.',
    }),
    ApiParam({ name: 'id', description: 'User ID' }),
    ApiBody({ type: UpdateUserInternalDto }),
    ApiResponse({ status: 200, description: 'User updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'User not found.' }),
    ApiResponse({ status: 409, description: 'Email already in use in this organization.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiFindUserProfileChanges() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a portal user's name and email history",
      description:
        'Returns every recorded change to the user’s full name and email, the newest first: who the account was at any time. The history starts at the invite, or for users invited before it existed, at a baseline of the values they had then.',
    }),
    ApiParam({ name: 'id', description: 'User ID' }),
    ApiResponse({ status: 200, description: 'History retrieved.', type: [UserProfileChangeDto] }),
    ApiResponse({ status: 404, description: 'User not found in this organization.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiDeleteUser() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete portal user',
      description:
        'Permanently deletes a portal user. Their sessions, verifications, saved table views, role assignments and name history cascade away, and any live connections are signed out immediately. The organization’s last remaining user cannot be deleted, nor can a user with recorded activity — suspend them instead, so the history keeps who did it.',
    }),
    ApiParam({ name: 'id', description: 'User ID' }),
    ApiResponse({ status: 200, description: 'User removed successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'This is the organization’s last remaining portal user.' }),
    ApiResponse({ status: 409, description: 'The user has recorded activity; suspend them instead.' }),
    ApiResponse({ status: 404, description: 'User not found in this organization.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiResendInvite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Resend invitation email',
      description:
        'Resends the invitation email to a PENDING user with a fresh SET_PASSWORD token. Deletes all existing sessions before creating a new one.',
    }),
    ApiParam({ name: 'id', description: 'User ID' }),
    ApiResponse({ status: 200, description: 'Invitation resent successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'User is not in PENDING status or has already set a password.' }),
    ApiResponse({ status: 404, description: 'User not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}
