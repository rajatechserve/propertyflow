import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PeriodQueryDto } from '../../common/dto/period-query.dto';
import { CurrentUser, Roles } from '../../common/decorators';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { DashboardService, DashboardSummary } from './dashboard.service';

@ApiTags('dashboard')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Portfolio counts and monthly expected/collected/pending rent' })
  summary(
    @Query() query: PeriodQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<DashboardSummary> {
    return this.service.summary(query, user.id);
  }
}
