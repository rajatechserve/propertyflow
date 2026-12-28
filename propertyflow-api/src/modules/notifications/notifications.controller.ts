import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import {
  CreateTemplateDto,
  ListLogsQueryDto,
  ListTemplatesQueryDto,
  RentReminderDto,
  SendNotificationDto,
  UpdateTemplateDto,
} from './notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('templates')
  templates(@Query() query: ListTemplatesQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.listTemplates(query, user.id);
  }

  @Post('templates')
  createTemplate(@Body() dto: CreateTemplateDto, @CurrentUser() user: AuthUser) {
    return this.service.createTemplate(dto, user.id);
  }

  @Patch('templates/:id')
  updateTemplate(
    @Param('id', uuidPipe()) id: string,
    @Body() dto: UpdateTemplateDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.updateTemplate(id, dto, user.id);
  }

  @Get('logs')
  logs(@Query() query: ListLogsQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.listLogs(query, user.id);
  }

  @Post('send')
  send(@Body() dto: SendNotificationDto, @CurrentUser() user: AuthUser) {
    return this.service.send(dto, user.id);
  }

  @Post('rent-reminders')
  reminders(@Body() dto: RentReminderDto, @CurrentUser() user: AuthUser) {
    return this.service.sendRentReminders(dto, user.id);
  }
}
