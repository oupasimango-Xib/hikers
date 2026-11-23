import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  SafetyAlert,
  AlertSeverity,
  AlertStatus,
} from './entities/safety-alert.entity';
import { User } from '../users/entities/user.entity';
import { DriversGateway } from '../drivers/drivers.gateway';
import { MockSmsProvider } from '../auth/sms/mock-sms.provider';
import { TriggerSosDto } from './dto/trigger-sos.dto';
import { ResolveAlertDto } from './dto/resolve-alert.dto';

@Injectable()
export class SafetyService {
  private readonly logger = new Logger('SafetyService');

  constructor(
    @InjectRepository(SafetyAlert)
    private readonly alertRepository: Repository<SafetyAlert>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly driversGateway: DriversGateway,
    private readonly smsProvider: MockSmsProvider,
  ) {}

  async triggerSos(userId: string, dto: TriggerSosDto): Promise<SafetyAlert> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    const alert = this.alertRepository.create({
      userId,
      userRole: user?.role || 'passenger',
      rideId: dto.rideId,
      latitude: dto.latitude,
      longitude: dto.longitude,
      severity: AlertSeverity.CRITICAL,
      status: AlertStatus.TRIGGERED,
      incidentDetails: dto.incidentDetails || 'EMERGENCY SOS BEACON TRIGGERED',
    });

    const saved = await this.alertRepository.save(alert);

    // Broadcast urgent beacon to Admin & Safety Ops Console
    this.driversGateway.emitToRoom('admin:dashboard', 'safety:emergency_sos', {
      alertId: saved.id,
      userId: user?.id,
      userName: user?.name,
      userPhone: user?.phone,
      userRole: user?.role,
      latitude: saved.latitude,
      longitude: saved.longitude,
      timestamp: saved.createdAt,
    });

    // Notify emergency contacts via SMS if configured
    if (user?.emergencyContactPhone) {
      const emergencyMsg = `🚨 EMERGENCY ALERT: ${user.name || 'Your contact'} triggered an SOS beacon on HIKERS at location https://maps.google.com/?q=${dto.latitude},${dto.longitude}. Please check on them immediately.`;
      await this.smsProvider.sendSms(user.emergencyContactPhone, emergencyMsg);
    }

    this.logger.error(
      `🚨 CRITICAL SOS BEACON TRIGGERED by User ${userId} at [${dto.latitude}, ${dto.longitude}]`,
    );

    return saved;
  }

  async resolveAlert(alertId: string, dto: ResolveAlertDto): Promise<SafetyAlert> {
    const alert = await this.alertRepository.findOne({ where: { id: alertId } });
    if (!alert) {
      throw new NotFoundException(`Safety alert #${alertId} not found`);
    }

    alert.status = dto.status;
    alert.resolutionNotes = dto.resolutionNotes;
    const updated = await this.alertRepository.save(alert);

    this.driversGateway.emitToRoom('admin:dashboard', 'safety:alert_updated', updated);

    return updated;
  }

  async findAllAlerts(): Promise<SafetyAlert[]> {
    return this.alertRepository.find({
      relations: ['user', 'ride'],
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }
}
