import { IsEnum, IsNotEmpty, IsNumber, IsString } from 'class-validator';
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
}
