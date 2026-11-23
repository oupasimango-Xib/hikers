import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { DriverVerificationStatus } from '../entities/user.entity';

export class VerifyDriverDto {
  @IsNotEmpty()
  @IsEnum(DriverVerificationStatus)
  status: DriverVerificationStatus;

  @IsOptional()
  @IsString()
  reason?: string;
}
