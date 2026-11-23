import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { AlertStatus } from '../entities/safety-alert.entity';

export class ResolveAlertDto {
  @IsEnum(AlertStatus)
  status: AlertStatus;

  @IsNotEmpty()
  @IsString()
  resolutionNotes: string;
}
