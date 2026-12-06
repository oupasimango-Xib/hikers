import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SendRideMessageDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(400)
  text: string;
}

export class TipRideDto {
  @IsNumber()
  @Min(0)
  @Max(500)
  tipZar: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;
}
