import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { AdminSubscriptionsService } from './admin-subscriptions.service';
import { AdminUsersService } from './admin-users.service';
import { AdminUsersQueryDto, CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-users.dto';
import {
  AdminSubscriptionPlansQueryDto,
  AdminSubscriptionsQueryDto,
  CreateOwnerSubscriptionDto,
  CreateSubscriptionPlanDto,
  UpdateOwnerSubscriptionDto,
  UpdateSubscriptionPlanDto,
} from './dto/subscriptions.dto';

@ApiTags('admin')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly users: AdminUsersService,
    private readonly subscriptions: AdminSubscriptionsService,
  ) {}

  @Get('users')
  @ApiOperation({ summary: 'List users for administration (paginated)' })
  listUsers(@Query() query: AdminUsersQueryDto) {
    return this.users.list(query);
  }

  @Get('users/:id')
  getUser(@Param('id', uuidPipe()) id: string) {
    return this.users.get(id);
  }

  @Post('users')
  createUser(@Body() dto: CreateAdminUserDto, @CurrentUser() user: AuthUser) {
    return this.users.create(dto, user.id);
  }

  @Patch('users/:id')
  updateUser(
    @Param('id', uuidPipe()) id: string,
    @Body() dto: UpdateAdminUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.users.update(id, dto, user.id);
  }

  @Get('organizations')
  listOrganizations(@Query() query: AdminUsersQueryDto) {
    return this.users.organizations(query);
  }

  @Get(['subscription-plans', 'subscriptions/plans'])
  listPlans(@Query() query: AdminSubscriptionPlansQueryDto) {
    return this.subscriptions.listPlans(query);
  }

  @Post(['subscription-plans', 'subscriptions/plans'])
  createPlan(@Body() dto: CreateSubscriptionPlanDto) {
    return this.subscriptions.createPlan(dto);
  }

  @Patch(['subscription-plans/:id', 'subscriptions/plans/:id'])
  updatePlan(@Param('id', uuidPipe()) id: string, @Body() dto: UpdateSubscriptionPlanDto) {
    return this.subscriptions.updatePlan(id, dto);
  }

  @Get('subscriptions')
  listSubscriptions(@Query() query: AdminSubscriptionsQueryDto) {
    return this.subscriptions.listSubscriptions(query);
  }

  @Post('subscriptions')
  createSubscription(@Body() dto: CreateOwnerSubscriptionDto, @CurrentUser() user: AuthUser) {
    return this.subscriptions.createSubscription(dto, user.id);
  }

  @Patch('subscriptions/:id')
  updateSubscription(
    @Param('id', uuidPipe()) id: string,
    @Body() dto: UpdateOwnerSubscriptionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.subscriptions.updateSubscription(id, dto, user.id);
  }
}
