import { OrganizationDomainRepository } from '@domain/organization/repositories/organization.repository';
import { SessionDomainService } from '@domain/session/services/session.service';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TablePageRequest } from '@vritti/api-sdk/data-table';
import { and, eq } from '@vritti/api-sdk/drizzle-orm';
import { EmailService } from '@vritti/api-sdk/email';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { changesBetween } from '@vritti/platform/activity';
import { AUTH_STATUS_EVENTS, SessionRevokedEvent, UserUpdatedEvent } from '@/common/events/auth-status.events';
import { SessionTypeValues, type User, UserProfileChangeTypeValues, UserStatusValues, users } from '@/db/schema';
import { UserDto } from '../dto/entity/user.dto';
import { UserProfileChangeDto } from '../dto/entity/user-profile-change.dto';
import { CreateUserInternalDto } from '../dto/request/create-user-internal.dto';
import { UpdateUserInternalDto } from '../dto/request/update-user-internal.dto';
import type { UsersTableResponseDto } from '../dto/response/users-table-response.dto';
import { UserDomainRepository } from '../repositories/user.repository';
import { UserProfileChangesDomainRepository } from '../repositories/user-profile-changes.repository';

export interface LookupOrganizationSummary {
  id: string;
  name: string;
  subdomain: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
}

export interface LookupOrganizationsResult {
  organizations: LookupOrganizationSummary[];
}

@Injectable()
export class UserDomainService {
  private readonly logger = new Logger(UserDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    fullName: { column: users.fullName, type: 'string' },
    email: { column: users.email, type: 'string' },
    status: { column: users.status, type: 'string' },
    createdAt: { column: users.createdAt, type: 'string' },
  };

  constructor(
    private readonly userRepository: UserDomainRepository,
    private readonly profileChangesRepository: UserProfileChangesDomainRepository,
    private readonly organizationRepository: OrganizationDomainRepository,
    private readonly sessionService: SessionDomainService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // Returns paginated user options for the select component
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`Fetched user select options (limit: ${query.limit}, offset: ${query.offset})`);

    return this.userRepository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: users.id } },
      label: { default: 'fullName', allowed: { fullName: users.fullName } },
      description: { default: 'email', allowed: { email: users.email } },
      orderBy: { default: 'fullName', allowed: { fullName: users.fullName, email: users.email } },
    });
  }

  // Creates a portal user from a cloud-server internal request and sends invite email
  async createFromCloud(orgId: string, dto: CreateUserInternalDto): Promise<SuccessResponseDto> {
    const existingUser = await this.userRepository.findByEmailAndOrg(dto.email, orgId);
    if (existingUser) {
      throw new ConflictException({
        label: 'User Already Exists',
        detail: `A user with email ${dto.email} already exists in this organization.`,
        errors: [{ field: 'email', message: 'Already invited' }],
      });
    }

    const displayName = dto.fullName.trim().split(' ')[0];

    const user = await this.userRepository.transaction(async () => {
      const created = await this.userRepository.create({
        email: dto.email,
        fullName: dto.fullName,
        displayName,
        organizationId: orgId,
        status: 'PENDING',
        ...(dto.phone && { phone: dto.phone }),
        ...(dto.phoneCountry && { phoneCountry: dto.phoneCountry }),
        locale: dto.locale,
        timezone: dto.timezone,
      });
      await this.profileChangesRepository.insert({
        organizationId: orgId,
        userId: created.id,
        type: UserProfileChangeTypeValues.CREATED,
        changes: changesBetween({ fullName: null, email: null }, { fullName: created.fullName, email: created.email }),
      });
      return created;
    });

    this.logger.log(`Created portal user from cloud: ${user.email} (${user.id})`);

    const org = await this.organizationRepository.findById(orgId);
    if (!org) throw new NotFoundException('Organization not found.');
    const baseDomain = this.config.getOrThrow<string>('BASE_DOMAIN');
    const { accessToken } = await this.sessionService.createSession(user.id, SessionTypeValues.SET_PASSWORD, {
      organizationId: org.id,
      subdomain: org.subdomain,
    });
    const inviteUrl = `https://${org.subdomain}.${baseDomain}/accept-invite?token=${accessToken}`;
    await this.emailService.sendInviteEmail({
      to: user.email,
      name: user.fullName,
      inviteUrl,
    });

    return { success: true, message: 'User invited successfully.' };
  }

  // Finds a user by email for auth — returns entity (not DTO)
  async findByEmail(email: string): Promise<User | undefined> {
    return this.userRepository.findByEmail(email);
  }

  // Finds a user by email within a specific organization — returns entity (not DTO)
  async findByEmailAndOrg(email: string, organizationId: string): Promise<User | undefined> {
    return this.userRepository.findByEmailAndOrg(email, organizationId);
  }

  // Finds all users with the given email across all orgs, with organization data
  async findAllByEmailWithOrg(email: string) {
    return this.userRepository.findAllByEmailWithOrg(email);
  }

  // Looks up all organizations a user belongs to by email
  async lookupOrganizationsByEmail(email: string): Promise<LookupOrganizationsResult> {
    const usersWithOrg = await this.userRepository.findAllByEmailWithOrg(email);

    if (usersWithOrg.length === 0) {
      throw new NotFoundException({
        label: 'Account Not Found',
        detail: 'No account is associated with this email address. Please check the email and try again.',
        errors: [{ field: 'email', message: 'No organization found for this email' }],
      });
    }

    return {
      organizations: usersWithOrg.map((u) => ({
        id: u.organization.id,
        name: u.organization.name,
        subdomain: u.organization.subdomain,
        logoLightUrl: u.organization.logoLightUrl,
        logoDarkUrl: u.organization.logoDarkUrl,
      })),
    };
  }

  // Finds a user by ID — returns entity (not DTO)
  async findById(id: string): Promise<User | undefined> {
    return this.userRepository.findById(id);
  }

  // Finds a user by ID or throws NotFoundException
  async findByIdOrThrow(id: string): Promise<User> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    return user;
  }

  // Returns the full names of an organization's users by id, leaving out ids it has no user for
  async findNamesByIds(organizationId: string, ids: string[]): Promise<Map<string, string>> {
    const rows = await this.userRepository.findNamesByIds(organizationId, [...new Set(ids)]);
    return new Map(rows.map((row) => [row.id, row.fullName]));
  }

  // Updates the last login timestamp for a user
  async updateLastLogin(id: string): Promise<void> {
    await this.userRepository.updateLastLogin(id);
  }

  // Sets password hash and activates the user
  async setPassword(id: string, passwordHash: string): Promise<void> {
    await this.userRepository.setPassword(id, passwordHash);
    this.logger.log(`Password set for user: ${id}`);
  }

  // Returns paginated, filtered, and sorted portal users for the data table
  async getUsersForTable(orgId: string, page: TablePageRequest): Promise<UsersTableResponseDto> {
    const { filters, search, sort, pagination } = page;
    const where = and(
      eq(users.organizationId, orgId),
      FilterProcessor.buildWhere(filters, UserDomainService.FIELD_MAP),
      FilterProcessor.buildSearch(search, UserDomainService.FIELD_MAP),
    );
    const orderBy = FilterProcessor.buildOrderBy(sort, UserDomainService.FIELD_MAP);

    const { result, count } = await this.userRepository.findForTable({
      where,
      orderBy,
      limit: pagination.limit,
      offset: pagination.offset,
    });

    this.logger.log(`Fetched users table for org ${orgId} (${count} results)`);
    return { result: result.map(UserDto.from), count };
  }

  // Updates a portal user's details from a cloud-server internal request
  async updateFromCloud(id: string, dto: UpdateUserInternalDto): Promise<SuccessResponseDto> {
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException('User not found.');

    // Check for email uniqueness within the same org if email is being changed
    if (dto.email && dto.email !== user.email) {
      const existing = await this.userRepository.findByEmailAndOrg(dto.email, user.organizationId);
      if (existing) {
        throw new ConflictException({
          label: 'Email Already In Use',
          detail: `A user with email ${dto.email} already exists in this organization.`,
          errors: [{ field: 'email', message: 'Already in use' }],
        });
      }
    }

    const changes = changesBetween(
      { fullName: user.fullName, email: user.email },
      { fullName: dto.fullName || undefined, email: dto.email || undefined },
    );
    await this.userRepository.transaction(async () => {
      await this.userRepository.update(id, {
        ...(dto.email && { email: dto.email }),
        ...(dto.fullName && { fullName: dto.fullName }),
        ...(dto.status && {
          status: dto.status as (typeof UserStatusValues)[keyof typeof UserStatusValues],
        }),
        ...(dto.locale && { locale: dto.locale }),
        ...(dto.timezone && { timezone: dto.timezone }),
        // Presence check, not truthiness — an empty phone must actually clear the column
        ...(dto.phone !== undefined && { phone: dto.phone || null }),
        updatedAt: new Date(),
      });
      if (changes.length > 0) {
        await this.profileChangesRepository.insert({
          organizationId: user.organizationId,
          userId: id,
          type: UserProfileChangeTypeValues.UPDATED,
          changes,
        });
      }
    });

    // Re-push fresh auth-state to the user's live SSE connections (locale/timezone changed)
    this.eventEmitter.emit(AUTH_STATUS_EVENTS.USER_UPDATED, new UserUpdatedEvent(id));

    return { success: true, message: 'User updated successfully.' };
  }

  // Returns every recorded change to a user's name and email, the newest first: who the account was at any time
  async findProfileChanges(orgId: string, id: string): Promise<UserProfileChangeDto[]> {
    const user = await this.userRepository.findById(id);
    // A user from another organization is reported as missing rather than forbidden
    if (!user || user.organizationId !== orgId) throw new NotFoundException('User not found.');
    return (await this.profileChangesRepository.findByUser(id)).map((row) => UserProfileChangeDto.from(row));
  }

  // Permanently deletes a portal user from a cloud-server internal request
  async deleteFromCloud(orgId: string, id: string): Promise<SuccessResponseDto> {
    const user = await this.userRepository.findById(id);
    // A user from another organization is reported as missing rather than forbidden
    if (!user || user.organizationId !== orgId) throw new NotFoundException('User not found.');

    const remaining = await this.userRepository.count(eq(users.organizationId, orgId));
    if (remaining <= 1) {
      throw new BadRequestException({
        label: 'Last User',
        detail: "This is the organization's only portal user. Invite another user before removing this one.",
      });
    }

    // The session rows cascade away with the user, but a cascade fires no event — push the logout to their live SSE
    // connections first so open tabs do not wait for a token refresh
    this.eventEmitter.emit(AUTH_STATUS_EVENTS.SESSION_REVOKED, new SessionRevokedEvent(user.id));

    await this.userRepository.delete(id);

    this.logger.log(`Deleted portal user: ${user.email} (${user.id})`);

    return { success: true, message: 'User removed successfully.' };
  }

  // Resends invitation email to a pending user with a fresh SET_PASSWORD token
  async resendInvite(id: string): Promise<SuccessResponseDto> {
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException('User not found.');

    if (user.status !== 'PENDING') {
      throw new BadRequestException({
        label: 'Cannot Resend Invite',
        detail: 'Invitations can only be resent to users with pending status.',
      });
    }

    if (user.passwordHash) {
      throw new BadRequestException({
        label: 'Cannot Resend Invite',
        detail: 'This user has already set their password. They can log in directly.',
      });
    }

    // Clear any existing sessions before creating a fresh invite token
    await this.sessionService.deleteAllUserSessions(user.id);

    const org = await this.organizationRepository.findById(user.organizationId);
    if (!org) throw new NotFoundException('Organization not found.');

    const baseDomain = this.config.getOrThrow<string>('BASE_DOMAIN');
    const { accessToken } = await this.sessionService.createSession(user.id, 'SET_PASSWORD', {
      organizationId: org.id,
      subdomain: org.subdomain,
    });
    const inviteUrl = `https://${org.subdomain}.${baseDomain}/accept-invite?token=${accessToken}`;
    await this.emailService.sendInviteEmail({
      to: user.email,
      name: user.fullName,
      inviteUrl,
    });

    this.logger.log(`Resent invitation to user: ${user.email} (${user.id})`);

    return { success: true, message: 'Invitation email resent successfully.' };
  }
}
