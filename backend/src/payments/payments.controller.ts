import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { InitiatePaymentDto } from './dto/initiate-payment.dto';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('initiate')
  async initiate(
    @CurrentUser('id') userId: string,
    @Body() dto: InitiatePaymentDto,
  ) {
    return this.paymentsService.initiatePayment(userId, dto);
  }

  @Post(':id/confirm-cash')
  async confirmCash(
    @CurrentUser('id') driverId: string,
    @Param('id') paymentId: string,
  ) {
    return this.paymentsService.confirmCashPayment(driverId, paymentId);
  }

  @Get('ride/:rideId')
  async getByRide(@Param('rideId') rideId: string) {
    return this.paymentsService.getRidePayments(rideId);
  }
}
