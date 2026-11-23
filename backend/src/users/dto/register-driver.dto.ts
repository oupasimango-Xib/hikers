import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class RegisterDriverDto {
  @IsNotEmpty()
  @IsString()
  licenseNumber: string;

  @IsNotEmpty()
  @IsString()
  prdpNumber: string; // South African PrDP number

  @IsNotEmpty()
  @IsString()
  vehicleMake: string;

  @IsNotEmpty()
  @IsString()
  vehicleModel: string;

  @IsNotEmpty()
  @IsString()
  vehiclePlate: string;

  @IsNotEmpty()
  @IsString()
  vehicleColor: string;

  @IsOptional()
  @IsString()
  vehicleClass?: string; // standard, comfort, xl, bakkie
}
