import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DriversService } from './drivers.service';
import { DriversGateway } from './drivers.gateway';
import { DriversController } from './drivers.controller';
import { User } from '../users/entities/user.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [TypeOrmModule.forFeature([User]), AuthModule],
  controllers: [DriversController],
  providers: [DriversService, DriversGateway],
  exports: [DriversService, DriversGateway],
})
export class DriversModule {}
