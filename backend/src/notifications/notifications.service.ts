import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminNotification } from './entities/admin-notification.entity';
import { User, UserRole } from '../users/entities/user.entity';

type BroadcasterFn = (room: string, event: string, payload: any) => void;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('NotificationsService');
  private broadcasters: BroadcasterFn[] = [];

  constructor(
    @InjectRepository(AdminNotification)
    private readonly notificationRepo: Repository<AdminNotification>,
  ) {}

  registerBroadcaster(fn: BroadcasterFn) {
    this.broadcasters.push(fn);
  }

  async notifyNewSignup(user: Partial<User> & { id: string; phone: string; role: UserRole | string }) {
    const isDriver = user.role === UserRole.DRIVER || String(user.role) === 'driver';
    const displayName = user.name || (isDriver ? 'New Driver Partner' : 'New Passenger');
    const title = isDriver ? 'New Driver Signed Up' : 'New Passenger Signed Up';
    const message = isDriver
      ? `${displayName} (${user.phone}) registered as a driver (${user.subscriptionPlan || 'monthly_pro'}). Awaiting Admin review.`
      : `${displayName} (${user.phone}) registered as a verified passenger.`;

    const created = this.notificationRepo.create({
      type: 'new_signup',
      title,
      message,
      targetRole: isDriver ? 'driver' : 'passenger',
      userId: user.id,
      userName: displayName,
      userPhone: user.phone,
      subscriptionPlan: isDriver ? user.subscriptionPlan : undefined,
      profilePhotoUrl: user.profilePhotoUrl,
      isRead: false,
    });

    const saved = await this.notificationRepo.save(created);
    this.logger.log(`Admin notification recorded for ${saved.targetRole}: ${saved.userName}`);

    for (const emit of this.broadcasters) {
      try {
        emit('admin:dashboard', 'admin:new_signup', saved);
      } catch {}
    }

    return saved;
  }

  async findAllForAdmin(): Promise<AdminNotification[]> {
    return this.notificationRepo.find({
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async markRead(id: string): Promise<AdminNotification> {
    const notification = await this.notificationRepo.findOne({ where: { id } });
    if (!notification) {
      throw new NotFoundException(`Notification ${id} not found`);
    }
    notification.isRead = true;
    return this.notificationRepo.save(notification);
  }

  async markAllRead(): Promise<{ updated: boolean }> {
    await this.notificationRepo.update({ isRead: false }, { isRead: true });
    return { updated: true };
  }
}
