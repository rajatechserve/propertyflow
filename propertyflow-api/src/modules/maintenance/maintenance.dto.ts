import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MaintenancePriority, MaintenanceStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsDateInput, IsMoney, Trim } from '../../common/utils/validators';

export class CreateMaintenanceDto {
  @ApiProperty()
  @IsUUID('4')
  propertyId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  unitId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  tenantId?: string;

  @ApiProperty({ example: 'Leaking tap' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ enum: MaintenancePriority })
  @IsOptional()
  @IsEnum(MaintenancePriority)
  priority?: MaintenancePriority;
}

export class UpdateMaintenanceStatusDto {
  @ApiProperty({ enum: MaintenanceStatus })
  @IsEnum(MaintenanceStatus)
  status!: MaintenanceStatus;

  @ApiPropertyOptional({ description: 'Required when assigning' })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(120)
  assignedTo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  resolutionNotes?: string;
}

export class CreateMaintenanceExpenseDto {
  @ApiProperty()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  description!: string;

  @ApiProperty({ example: '650.00' })
  @IsMoney(true)
  amount!: string;

  @ApiProperty({ example: '2026-12-24' })
  @IsDateInput()
  expenseDate!: string;
}

export class ListMaintenanceQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  propertyId?: string;

  @ApiPropertyOptional({ enum: MaintenanceStatus })
  @IsOptional()
  @IsEnum(MaintenanceStatus)
  status?: MaintenanceStatus;

  @ApiPropertyOptional({ enum: MaintenancePriority })
  @IsOptional()
  @IsEnum(MaintenancePriority)
  priority?: MaintenancePriority;
}
