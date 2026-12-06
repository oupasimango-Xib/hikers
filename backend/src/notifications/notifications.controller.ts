import { Controller, Get, Patch, Post, Param, Body, UseGuards, BadRequestException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';

@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('admin')
  async listAdminNotifications() {
    return this.notificationsService.findAllForAdmin();
  }

  @Post('broadcast')
  async sendBroadcast(
    @Body()
    body: {
      title?: string;
      message?: string;
      audience?: 'all' | 'drivers' | 'passengers';
      region?: string;
    },
    @CurrentUser() admin: User,
  ) {
    if (!body?.message?.trim()) {
      throw new BadRequestException('Broadcast message is required.');
    }
    return this.notificationsService.sendFleetBroadcast({
      title: body.title || 'HIKERS HQ Operations Alert',
      message: body.message,
      audience: body.audience || 'all',
      region: body.region || 'All SA',
      senderName: admin?.name || 'HIKERS HQ Admin',
      senderId: admin?.id,
    });
  }

  @Patch('admin/read-all')
  async markAllRead() {
    return this.notificationsService.markAllRead();
  }

  @Patch('admin/:id/read')
  async markRead(@Param('id') id: string) {
    return this.notificationsService.markRead(id);
  }
}
