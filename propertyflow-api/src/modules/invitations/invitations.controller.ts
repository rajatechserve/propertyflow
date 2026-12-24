import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public } from '../../common/decorators';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { AcceptInvitationDto, CreateInvitationDto, RegisterDeviceDto } from './invitations.dto';
import { InvitationsService } from './invitations.service';

@ApiTags('invitations')
@ApiBearerAuth()
@ApiErrors()
@Controller()
export class InvitationsController {
  constructor(private readonly service: InvitationsService) {}

  @Get('invitations')
  list(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.list(query, user.id);
  }

  @Post('invitations')
  create(@Body() dto: CreateInvitationDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user.id);
  }

  @Public()
  @Post('invitations/accept')
  @HttpCode(200)
  accept(@Body() dto: AcceptInvitationDto) {
    return this.service.accept(dto);
  }

  @Post('devices')
  @HttpCode(200)
  registerDevice(@Body() dto: RegisterDeviceDto, @CurrentUser() user: AuthUser) {
    return this.service.registerDevice(dto, user.id);
  }
}
