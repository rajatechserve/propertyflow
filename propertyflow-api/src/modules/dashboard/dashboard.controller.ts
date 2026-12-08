import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PeriodQueryDto } from '../../common/dto/period-query.dto';
import { ApiErrors } from '../../common/swagger/envelope';
import { DashboardService, DashboardSummary } from './dashboard.service';

@ApiTags('dashboard')
@ApiBearerAuth()
@ApiErrors()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Portfolio counts and monthly expected/collected/pending rent' })
  summary(@Query() query: PeriodQueryDto): Promise<DashboardSummary> {
    return this.service.summary(query);
  }
}
