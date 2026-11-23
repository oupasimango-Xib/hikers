import { IsEnum, IsNotEmpty, IsUUID } from 'class-validator';
import { PaymentGateway } from '../entities/payment.entity';

export class InitiatePaymentDto {
  @IsNotEmpty()
  @IsUUID()
  rideId: string;

  @IsEnum(PaymentGateway)
  gateway: PaymentGateway;
}
