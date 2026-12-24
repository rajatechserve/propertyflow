import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { IsMoney } from '../../common/utils/validators';

export class CreateInvoiceOrderDto {
  @ApiProperty()
  @IsUUID('4')
  invoiceId!: string;

  @ApiPropertyOptional({ description: 'Defaults to the outstanding balance' })
  @IsOptional()
  @IsMoney(true)
  amount?: string;
}

export class VerifyPaymentDto {
  @ApiProperty()
  @IsString()
  @MaxLength(100)
  razorpayOrderId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(100)
  razorpayPaymentId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(200)
  razorpaySignature!: string;
}

export class SubscriptionCheckoutDto {
  @ApiProperty()
  @IsUUID('4')
  planId!: string;
}
