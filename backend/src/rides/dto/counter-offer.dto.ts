import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CounterOfferDto {
  @IsNumber()
  @Min(20)
  offeredFare: number;

  @IsOptional()
  @IsNumber()
  etaMin?: number;
}

export class AcceptOfferDto {
  @IsString()
  offerId: string;
}
