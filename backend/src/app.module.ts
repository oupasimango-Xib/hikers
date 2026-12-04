import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { RidesModule } from './rides/rides.module';
import { DriversModule } from './drivers/drivers.module';
import { PaymentsModule } from './payments/payments.module';
import { SafetyModule } from './safety/safety.module';
import { NotificationsModule } from './notifications/notifications.module';

import { User } from './users/entities/user.entity';
import { Ride } from './rides/entities/ride.entity';
import { Payment } from './payments/entities/payment.entity';
import { SafetyAlert } from './safety/entities/safety-alert.entity';
import { AdminNotification } from './notifications/entities/admin-notification.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../.env', '.env'],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5433),
        username: config.get<string>('DB_USERNAME', 'hikers_user'),
        password: config.get<string>('DB_PASSWORD', 'hikers_secret_pass'),
        database: config.get<string>('DB_DATABASE', 'hikers_db'),
        entities: [User, Ride, Payment, SafetyAlert, AdminNotification],
        synchronize: config.get<boolean>('DB_SYNCHRONIZE', true),
        logging: config.get<boolean>('DB_LOGGING', false),
        retryAttempts: 3,
        retryDelay: 3000,
      }),
    }),
    HealthModule,
    AuthModule,
    UsersModule,
    RidesModule,
    DriversModule,
    PaymentsModule,
    SafetyModule,
    NotificationsModule,
  ],
})
export class AppModule {}
