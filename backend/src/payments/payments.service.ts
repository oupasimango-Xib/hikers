import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Payment,
  PaymentGateway,
  PaymentTransactionStatus,
} from './entities/payment.entity';
import { Ride, PaymentStatus } from '../rides/entities/ride.entity';
import { InitiatePaymentDto } from './dto/initiate-payment.dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('PaymentsService');

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(Ride)
    private readonly rideRepository: Repository<Ride>,
  ) {}

  async initiatePayment(payerId: string, dto: InitiatePaymentDto): Promise<Payment> {
    const ride = await this.rideRepository.findOne({ where: { id: dto.rideId } });
    if (!ride) {
      throw new NotFoundException(`Ride #${dto.rideId} not found`);
    }

    const reference = `HIKERS-${dto.gateway.toUpperCase()}-${Date.now()}`;
    const payment = this.paymentRepository.create({
      rideId: ride.id,
      payerId,
      amount: ride.fare,
      currency: 'ZAR',
      gateway: dto.gateway,
      status:
        dto.gateway === PaymentGateway.CASH
          ? PaymentTransactionStatus.PENDING
          : PaymentTransactionStatus.SUCCESS, // Simulated instant confirmation for card/EFT
      transactionReference: reference,
      gatewayResponse: {
        initiatedAt: new Date().toISOString(),
        provider: dto.gateway,
      },
    });

    const savedPayment = await this.paymentRepository.save(payment);

    if (savedPayment.status === PaymentTransactionStatus.SUCCESS) {
      ride.paymentStatus = PaymentStatus.PAID;
      await this.rideRepository.save(ride);
    }

    this.logger.log(`💳 Payment initiated for Ride ${ride.id}: R${ride.fare} via ${dto.gateway}`);
    return savedPayment;
  }

  async confirmCashPayment(driverId: string, paymentId: string): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({
      where: { id: paymentId },
      relations: ['ride'],
    });

    if (!payment) {
      throw new NotFoundException(`Payment #${paymentId} not found`);
    }

    if (payment.ride.driverId !== driverId) {
      throw new BadRequestException('Only the assigned driver can confirm cash receipt');
    }

    payment.status = PaymentTransactionStatus.SUCCESS;
    const updated = await this.paymentRepository.save(payment);

    payment.ride.paymentStatus = PaymentStatus.PAID;
    await this.rideRepository.save(payment.ride);

    this.logger.log(`💵 Driver ${driverId} confirmed cash receipt for Ride ${payment.rideId}`);
    return updated;
  }

  async getRidePayments(rideId: string): Promise<Payment[]> {
    return this.paymentRepository.find({
      where: { rideId },
      order: { createdAt: 'DESC' },
    });
  }
}
