import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthModule } from './health/health.module';
import { User } from './users/entities/user.entity';
import { Ride } from './rides/entities/ride.entity';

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
        port: config.get<number>('DB_PORT', 5432),
        username: config.get<string>('DB_USERNAME', 'hikers_user'),
        password: config.get<string>('DB_PASSWORD', 'hikers_secret_pass'),
        database: config.get<string>('DB_DATABASE', 'hikers_db'),
        entities: [User, Ride],
        synchronize: config.get<boolean>('DB_SYNCHRONIZE', true),
        logging: config.get<boolean>('DB_LOGGING', false),
        retryAttempts: 3,
        retryDelay: 3000,
      }),
    }),
    HealthModule,
  ],
})
export class AppModule {}
