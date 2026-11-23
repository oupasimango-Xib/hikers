import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { SafetyService } from './safety.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UserRole } from '../users/entities/user.entity';
import { TriggerSosDto } from './dto/trigger-sos.dto';
import { ResolveAlertDto } from './dto/resolve-alert.dto';

@Controller('safety')
export class SafetyController {
  constructor(private readonly safetyService: SafetyService) {}

  @Post('sos')
  @UseGuards(JwtAuthGuard)
  async triggerSos(
    @CurrentUser('id') userId: string,
    @Body() dto: TriggerSosDto,
  ) {
    return this.safetyService.triggerSos(userId, dto);
  }

  @Get('alerts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async getAlerts() {
    return this.safetyService.findAllAlerts();
  }

  @Patch('alerts/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async resolveAlert(
    @Param('id') alertId: string,
    @Body() dto: ResolveAlertDto,
  ) {
    return this.safetyService.resolveAlert(alertId, dto);
  }
}
