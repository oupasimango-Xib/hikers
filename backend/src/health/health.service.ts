import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface HealthCheckResult {
  status: string;
  timestamp: string;
  uptime: number;
  environment: string;
  database: 'connected' | 'disconnected' | 'disabled';
  services: {
    postgres: boolean;
    redis: boolean;
  };
}

@Injectable()
export class HealthService {
  constructor(private readonly dataSource?: DataSource) {}

  async check(): Promise<HealthCheckResult> {
    let dbConnected = false;
    try {
      if (this.dataSource && this.dataSource.isInitialized) {
        await this.dataSource.query('SELECT 1');
        dbConnected = true;
      }
    } catch {
      dbConnected = false;
    }

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      database: dbConnected ? 'connected' : 'disconnected',
      services: {
        postgres: dbConnected,
        redis: false, // Updated when Redis provider checks in
      },
    };
  }
}
