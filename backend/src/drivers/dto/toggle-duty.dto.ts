import { IsBoolean } from 'class-validator';

export class ToggleDutyDto {
  @IsBoolean()
  isOnline: boolean;
}
