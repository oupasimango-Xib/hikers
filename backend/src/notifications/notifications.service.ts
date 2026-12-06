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

  emitEvent(room: string, event: string, payload: any) {
    for (const emit of this.broadcasters) {
      try {
        emit(room, event, payload);
      } catch {}
    }
  }

  async sendFleetBroadcast(params: {
    title: string;
    message: string;
    audience: 'all' | 'drivers' | 'passengers';
    region?: string;
    senderName?: string;
    senderId?: string;
  }) {
    const cleanTitle = params.title.trim() || 'HIKERS HQ Dispatch Notice';
    const cleanMsg = params.message.trim();
    const regionLabel = params.region?.trim() || 'All SA';
    const payload = {
      id: `bcast-${Date.now()}`,
      title: cleanTitle,
      message: cleanMsg,
      audience: params.audience,
      region: regionLabel,
      senderName: params.senderName || 'HIKERS Safety Command',
      createdAt: new Date().toISOString(),
    };

    const saved = await this.saveAndBroadcast({
      type: 'hq_broadcast',
      title: `[${regionLabel}] ${cleanTitle}`,
      message: `(${params.audience.toUpperCase()}) ${cleanMsg}`,
      targetRole: params.audience,
      userId: params.senderId || 'hq-admin',
      userName: params.senderName || 'HIKERS Safety Command',
      userPhone: '+27820000001',
    });

    if (params.audience === 'drivers') {
      this.emitEvent('drivers:live', 'hq:broadcast', payload);
    } else {
      this.emitEvent('*', 'hq:broadcast', payload);
    }
    this.emitEvent('admin:dashboard', 'hq:broadcast', payload);

    return { broadcast: payload, notification: saved };
  }

  private async saveAndBroadcast(
    data: Partial<AdminNotification> & {
      type: string;
      title: string;
      message: string;
      targetRole: string;
      userId: string;
      userName: string;
      userPhone: string;
    },
  ) {
    const created = this.notificationRepo.create({
      ...data,
      isRead: false,
    });
    const saved = await this.notificationRepo.save(created);
    this.logger.log(`Admin notification [${saved.type}] for ${saved.targetRole}: ${saved.userName}`);

    for (const emit of this.broadcasters) {
      try {
        emit('admin:dashboard', 'admin:new_signup', saved);
        emit('admin:dashboard', 'admin:notification', saved);
      } catch {}
    }

    return saved;
  }

  async notifyNewSignup(user: Partial<User> & { id: string; phone: string; role: UserRole | string }) {
    const isDriver = user.role === UserRole.DRIVER || String(user.role) === 'driver';
    const displayName = user.name || (isDriver ? 'New Driver Partner' : 'New Passenger');
    const title = isDriver ? 'New Driver Enrolled' : 'New Passenger Signed Up';
    const docsList = [
      user.profilePhotoUrl ? 'Picture' : null,
      user.idDocumentPhotoUrl ? 'SA ID / PrDP' : null,
      user.vehiclePhotoUrl ? 'Vehicle Photo' : null,
    ]
      .filter(Boolean)
      .join(', ');
    const message = isDriver
      ? `${displayName} (${user.phone}) enrolled as a driver (${user.subscriptionPlan || 'monthly_pro'})${docsList ? ` with ${docsList}` : ''}. Awaiting Admin review.`
      : `${displayName} (${user.phone}) registered as a verified passenger.`;

    return this.saveAndBroadcast({
      type: isDriver ? 'driver_enrolment' : 'new_signup',
      title,
      message,
      targetRole: isDriver ? 'driver' : 'passenger',
      userId: user.id,
      userName: displayName,
      userPhone: user.phone,
      subscriptionPlan: isDriver ? user.subscriptionPlan : undefined,
      profilePhotoUrl: user.profilePhotoUrl,
    });
  }

  async notifyDriverEnrolled(user: Partial<User> & { id: string; phone: string }) {
    const displayName = user.name || 'Driver Partner';
    return this.saveAndBroadcast({
      type: 'driver_enrolment',
      title: 'Driver Enrolment Submitted',
      message: `${displayName} (${user.phone}) submitted vehicle & PrDP enrolment (${user.vehiclePlate || 'Pending Plate'}) for Admin review.`,
      targetRole: 'driver',
      userId: user.id,
      userName: displayName,
      userPhone: user.phone,
      subscriptionPlan: user.subscriptionPlan,
      profilePhotoUrl: user.profilePhotoUrl,
    });
  }

  async notifyDocumentUploaded(
    user: Partial<User> & { id: string; phone: string; role: UserRole | string },
    uploadedDocs: string[],
  ) {
    if (uploadedDocs.length === 0) return null;
    const isDriver = user.role === UserRole.DRIVER || String(user.role) === 'driver';
    const displayName = user.name || (isDriver ? 'Driver Partner' : 'Passenger');
    const title = isDriver
      ? 'Driver Uploaded Required Documents'
      : 'Passenger Uploaded Verification Document';
    return this.saveAndBroadcast({
      type: 'document_upload',
      title,
      message: `${displayName} (${user.phone}) uploaded: ${uploadedDocs.join(', ')}. Ready for Admin inspection.`,
      targetRole: isDriver ? 'driver' : 'passenger',
      userId: user.id,
      userName: displayName,
      userPhone: user.phone,
      subscriptionPlan: isDriver ? user.subscriptionPlan : undefined,
      profilePhotoUrl: user.profilePhotoUrl,
    });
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
