import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { CreateVisitorDto, ListVisitorsQueryDto } from './visitors.dto';
import { VisitorsService } from './visitors.service';

@ApiTags('visitors')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('visitors')
export class VisitorsController {
  constructor(private readonly service: VisitorsService) {}

  @Get()
  @ApiOperation({ summary: 'List/search visitor history (paginated)' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListVisitorsQueryDto) {
    return this.service.list(user.id, query);
  }

  @Post()
  @ApiOperation({ summary: 'Register a visitor' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateVisitorDto) {
    return this.service.create(user.id, dto);
  }

  @Post(':id/approve')
  approve(@CurrentUser() user: AuthUser, @Param('id', uuidPipe()) id: string) {
    return this.service.approve(user.id, id);
  }

  @Post(':id/reject')
  reject(@CurrentUser() user: AuthUser, @Param('id', uuidPipe()) id: string) {
    return this.service.reject(user.id, id);
  }

  @Post(':id/check-in')
  checkIn(@CurrentUser() user: AuthUser, @Param('id', uuidPipe()) id: string) {
    return this.service.checkIn(user.id, id);
  }

  @Post(':id/check-out')
  checkOut(@CurrentUser() user: AuthUser, @Param('id', uuidPipe()) id: string) {
    return this.service.checkOut(user.id, id);
  }
}
