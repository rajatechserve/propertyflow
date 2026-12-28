import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { CreateInvoiceOrderDto, VerifyPaymentDto } from '../razorpay/razorpay.dto';
import { PortalMaintenanceDto, PortalVisitorDto } from './portal.dto';
import { PortalService } from './portal.service';

@ApiTags('portal')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.TENANT)
@Controller('portal')
export class PortalController {
  constructor(private readonly service: PortalService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.service.me(user.id);
  }

  @Get('invoices')
  invoices(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.invoices(query, user.id);
  }

  @Get('payments')
  payments(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.payments(query, user.id);
  }

  @Get('maintenance')
  listMaintenance(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.listMaintenance(query, user.id);
  }

  @Post('maintenance')
  createMaintenance(@Body() dto: PortalMaintenanceDto, @CurrentUser() user: AuthUser) {
    return this.service.createMaintenance(dto, user.id);
  }

  @Get('visitors')
  listVisitors(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.listVisitors(query, user.id);
  }

  @Post('visitors')
  createVisitor(@Body() dto: PortalVisitorDto, @CurrentUser() user: AuthUser) {
    return this.service.createVisitor(dto, user.id);
  }

  @Post('pay/order')
  payOrder(@Body() dto: CreateInvoiceOrderDto, @CurrentUser() user: AuthUser) {
    return this.service.payOrder(dto, user.id);
  }

  @Post('pay/verify')
  @HttpCode(200)
  payVerify(@Body() dto: VerifyPaymentDto, @CurrentUser() user: AuthUser) {
    return this.service.payVerify(dto, user.id);
  }
}
