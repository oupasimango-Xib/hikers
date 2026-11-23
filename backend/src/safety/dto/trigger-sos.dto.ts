import { IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

export class TriggerSosDto {
  @IsOptional()
  @IsUUID()
  rideId?: string;

  @IsNumber()
  latitude: number;

  @IsNumber()
  longitude: number;

  @IsOptional()
  @IsString()
  incidentDetails?: string;
}
