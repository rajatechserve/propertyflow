import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { PeriodQueryDto } from '../../common/dto/period-query.dto';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import {
  CreateAccountingEntryDto,
  CreateDepositTransactionDto,
  ListAccountingEntriesQueryDto,
  ListDepositsQueryDto,
} from './accounting.dto';
import { AccountingService } from './accounting.service';

@ApiTags('accounting')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('accounting')
export class AccountingController {
  constructor(private readonly service: AccountingService) {}

  @Get('entries')
  @ApiOperation({ summary: 'List income/expense ledger entries' })
  entries(@Query() query: ListAccountingEntriesQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.listEntries(query, user.id);
  }

  @Post('entries')
  createEntry(@Body() dto: CreateAccountingEntryDto, @CurrentUser() user: AuthUser) {
    return this.service.createEntry(dto, user.id);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Monthly income, expense and net by property' })
  summary(@Query() query: PeriodQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.summary(query, user.id);
  }

  @Get('security-deposits')
  @ApiOperation({
    summary: 'Security deposit ledger; includes the balance when filtered by agreement',
  })
  deposits(@Query() query: ListDepositsQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.listDeposits(query, user.id);
  }

  @Post('security-deposits')
  @ApiOperation({
    summary: 'Receipt, deduction, refund or adjustment; refunds cannot exceed the balance',
  })
  createDeposit(@Body() dto: CreateDepositTransactionDto, @CurrentUser() user: AuthUser) {
    return this.service.createDeposit(dto, user.id);
  }
}
