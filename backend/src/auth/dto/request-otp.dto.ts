import { IsEnum, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { UserRole } from '../../users/entities/user.entity';

export class RequestOtpDto {
  @IsNotEmpty()
  @IsString()
  phone: string; // E.164 format, e.g. +27821234567

  @IsEnum(UserRole)
  role: UserRole;

  @IsOptional()
  @IsIn(['login', 'register'])
  mode?: 'login' | 'register';
}
