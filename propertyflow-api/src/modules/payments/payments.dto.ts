import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMode } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsDateInput, IsMoney, Trim } from '../../common/utils/validators';

export class CreatePaymentDto {
  @ApiProperty()
  @IsUUID('4')
  invoiceId!: string;

  @ApiProperty({ example: '5000.00' })
  @IsMoney(true)
  amountPaid!: string;

  @ApiProperty({ example: '2026-12-05' })
  @IsDateInput()
  paymentDate!: string;

  @ApiProperty({ enum: PaymentMode })
  @IsEnum(PaymentMode)
  paymentMode!: PaymentMode;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  referenceNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  remarks?: string;
}

export class ListPaymentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  invoiceId?: string;
}
