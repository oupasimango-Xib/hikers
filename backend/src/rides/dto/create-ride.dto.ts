import { IsArray, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { VehicleClass, PaymentMethod } from '../entities/ride.entity';

export class CreateRideDto {
  @IsNumber()
  originLat: number;

  @IsNumber()
  originLng: number;

  @IsNotEmpty()
  @IsString()
  originAddress: string;

  @IsNumber()
  destLat: number;

  @IsNumber()
  destLng: number;

  @IsNotEmpty()
  @IsString()
  destAddress: string;

  @IsEnum(VehicleClass)
  vehicleClass: VehicleClass;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @IsOptional()
  @IsString()
  pickupPhotoUrl?: string;

  @IsOptional()
  @IsNumber()
  offeredFare?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ridePreferences?: string[];
}
