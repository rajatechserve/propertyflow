import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import {
  CreateMaintenanceDto,
  CreateMaintenanceExpenseDto,
  ListMaintenanceQueryDto,
  UpdateMaintenanceStatusDto,
} from './maintenance.dto';
import { MaintenanceService } from './maintenance.service';

@ApiTags('maintenance')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly service: MaintenanceService) {}

  @Get()
  @ApiOperation({ summary: 'List maintenance requests (paginated, filterable)' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListMaintenanceQueryDto) {
    return this.service.list(user.id, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', uuidPipe()) id: string) {
    return this.service.get(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateMaintenanceDto) {
    return this.service.create(user.id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Open → Assigned → In Progress → Resolved → Closed' })
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', uuidPipe()) id: string,
    @Body() dto: UpdateMaintenanceStatusDto,
  ) {
    return this.service.updateStatus(user.id, id, dto);
  }

  @Post(':id/expenses')
  @ApiOperation({ summary: 'Record a maintenance expense (also posts an accounting entry)' })
  addExpense(
    @CurrentUser() user: AuthUser,
    @Param('id', uuidPipe()) id: string,
    @Body() dto: CreateMaintenanceExpenseDto,
  ) {
    return this.service.addExpense(user.id, id, dto);
  }
}
