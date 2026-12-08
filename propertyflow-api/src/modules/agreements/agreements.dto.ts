import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AgreementStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsDateInput, IsMoney } from '../../common/utils/validators';

export class CreateAgreementDto {
  @ApiProperty()
  @IsUUID('4')
  tenantId!: string;

  @ApiProperty()
  @IsUUID('4')
  propertyId!: string;

  @ApiProperty()
  @IsUUID('4')
  unitId!: string;

  @ApiProperty({ example: '2026-01-01' })
  @IsDateInput()
  startDate!: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateInput()
  endDate!: string;

  @ApiProperty({ example: '18000.00' })
  @IsMoney(true)
  monthlyRent!: string;

  @ApiPropertyOptional({ example: '54000.00' })
  @IsOptional()
  @IsMoney()
  securityDeposit?: string;

  @ApiPropertyOptional({ example: 5, minimum: 1, maximum: 28 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(28)
  dueDay?: number;
}

export class UpdateAgreementDto {
  @ApiPropertyOptional({ enum: AgreementStatus })
  @IsOptional()
  @IsEnum(AgreementStatus)
  status?: AgreementStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateInput()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMoney(true)
  monthlyRent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMoney()
  securityDeposit?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 28 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(28)
  dueDay?: number;
}

export class ListAgreementsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: AgreementStatus })
  @IsOptional()
  @IsEnum(AgreementStatus)
  status?: AgreementStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  tenantId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  unitId?: string;
}
