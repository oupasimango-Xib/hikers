import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export class VerifyOtpDto {
  @IsNotEmpty()
  @IsString()
  phone: string;

  @IsNotEmpty()
  @IsString()
  @Length(4, 6)
  code: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @Matches(/^\d{13}$/, {
    message: 'South African ID number must be exactly 13 digits',
  })
  saIdNumber?: string;

  @IsOptional()
  @IsIn(['login', 'register'])
  mode?: 'login' | 'register';

  @IsOptional()
  @IsString()
  vehicleMake?: string;

  @IsOptional()
  @IsString()
  vehicleModel?: string;

  @IsOptional()
  @IsString()
  vehiclePlate?: string;

  @IsOptional()
  @IsString()
  prdpNumber?: string;

  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @IsOptional()
  @IsString()
  vehicleColor?: string;

  @IsOptional()
  @IsString()
  vehicleClass?: string;

  @IsOptional()
  @IsString()
  profilePhotoUrl?: string;

  @IsOptional()
  @IsString()
  idDocumentPhotoUrl?: string;

  @IsOptional()
  @IsString()
  vehiclePhotoUrl?: string;

  @IsOptional()
  @IsIn(['weekly_starter', 'monthly_pro', 'fleet_unlimited'])
  subscriptionPlan?: 'weekly_starter' | 'monthly_pro' | 'fleet_unlimited';

  @IsOptional()
  @IsIn(['own_car', 'vehicle_finance', 'long_term_rental'])
  vehiclePlanType?: 'own_car' | 'vehicle_finance' | 'long_term_rental';

  @IsOptional()
  @IsNumber()
  monthlyKmPackage?: number;
}
