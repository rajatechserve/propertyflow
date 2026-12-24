import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { OrganizationsService } from './organizations.service';

@ApiTags('organizations')
@ApiBearerAuth()
@ApiErrors()
@Controller()
export class OrganizationsController {
  constructor(private readonly service: OrganizationsService) {}

  @Get('organizations/current')
  @ApiOperation({ summary: "Current user's organization and role" })
  current(@CurrentUser() user: AuthUser) {
    return this.service.current(user.id);
  }

  @Get('subscriptions/plans')
  @ApiOperation({ summary: 'Active subscription plans (pricing is configurable data)' })
  plans() {
    return this.service.plans();
  }

  @Get('subscriptions/current')
  @ApiOperation({ summary: 'Current subscription with property/unit usage' })
  subscription(@CurrentUser() user: AuthUser) {
    return this.service.subscription(user.id);
  }
}
