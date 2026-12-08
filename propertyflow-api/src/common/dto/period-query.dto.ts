import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class PeriodQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 12, description: 'Defaults to the current month' })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @ApiPropertyOptional({ description: 'Defaults to the current year' })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;
}

export class ExportQueryDto extends PeriodQueryDto {
  @ApiPropertyOptional({ enum: ['pdf', 'excel'], default: 'pdf' })
  @IsOptional()
  @IsIn(['pdf', 'excel'])
  format: 'pdf' | 'excel' = 'pdf';
}
