import { IsEnum, IsOptional, IsString } from 'class-validator';
import { RideStatus } from '../entities/ride.entity';

export class UpdateRideStatusDto {
  @IsEnum(RideStatus)
  status: RideStatus;

  @IsOptional()
  @IsString()
  cancellationReason?: string;

  @IsOptional()
  @IsString()
  pickupPin?: string;
}
