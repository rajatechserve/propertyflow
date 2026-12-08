import { ApiProperty } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@propertyflow.com', maxLength: 254 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'Admin@123', maxLength: 72 })
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'Admin@123', maxLength: 72 })
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  currentPassword!: string;

  @ApiProperty({
    example: 'NewStrong@456',
    description: '8-72 chars with upper, lower, digit and special character',
    minLength: 8,
    maxLength: 72,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message: 'newPassword must contain upper, lower, digit and special characters',
  })
  newPassword!: string;
}

export class AuthUserDto {
  @ApiProperty({ example: '3f2b8c1e-5d4a-4e6b-9a7c-1b2d3e4f5a6b' })
  id!: string;

  @ApiProperty({ example: 'admin@propertyflow.com' })
  email!: string;

  @ApiProperty({ enum: Role, example: Role.ADMIN })
  role!: Role;
}

export class LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}

export class ProfileDto extends AuthUserDto {
  @ApiProperty({ example: 'System Administrator', nullable: true })
  fullName!: string | null;
}

export class MessageDto {
  @ApiProperty({ example: true })
  done!: boolean;
}