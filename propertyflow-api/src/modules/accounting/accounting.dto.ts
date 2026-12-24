import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccountingEntryType, SecurityDepositTransactionType } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsDateInput, IsMoney, Trim } from '../../common/utils/validators';

export class CreateAccountingEntryDto {
  @ApiProperty({ enum: ['INCOME', 'EXPENSE'] })
  @IsIn(['INCOME', 'EXPENSE'])
  type!: 'INCOME' | 'EXPENSE';

  @ApiProperty({ example: 'Parking charges' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  description!: string;

  @ApiProperty({ example: '500.00' })
  @IsMoney(true)
  amount!: string;

  @ApiProperty({ example: '2026-12-24' })
  @IsDateInput()
  entryDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  propertyId?: string;
}

export class ListAccountingEntriesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: AccountingEntryType })
  @IsOptional()
  @IsEnum(AccountingEntryType)
  type?: AccountingEntryType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  propertyId?: string;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsDateInput()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateInput()
  to?: string;
}

export class CreateDepositTransactionDto {
  @ApiProperty()
  @IsUUID('4')
  agreementId!: string;

  @ApiProperty({ enum: SecurityDepositTransactionType })
  @IsEnum(SecurityDepositTransactionType)
  type!: SecurityDepositTransactionType;

  @ApiProperty({ example: '10000.00' })
  @IsMoney(true)
  amount!: string;

  @ApiProperty({ example: '2026-12-24' })
  @IsDateInput()
  transactionDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(250)
  description?: string;
}

export class ListDepositsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  agreementId?: string;
}
