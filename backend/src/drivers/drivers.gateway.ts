import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, Optional } from '@nestjs/common';
import { DriversService } from './drivers.service';
import { NotificationsService } from '../notifications/notifications.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class DriversGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger('DriversGateway');

  constructor(
    private readonly driversService: DriversService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {
    this.notificationsService?.registerBroadcaster((room, event, payload) => {
      if (room === '*') {
        this.broadcast(event, payload);
      } else {
        this.emitToRoom(room, event, payload);
      }
    });
  }

  handleConnection(client: Socket) {
    this.logger.log(`🔌 Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`❌ Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join_room')
  handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { room: string },
  ) {
    client.join(data.room);
    this.logger.log(`Client ${client.id} joined room: ${data.room}`);
    return { event: 'room_joined', room: data.room };
  }

  @SubscribeMessage('driver:update_location')
  async handleDriverLocation(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      driverId: string;
      lat: number;
      lng: number;
      heading?: number;
      speed?: number;
      rideId?: string;
    },
  ) {
    const updated = await this.driversService.updateLocation(
      data.driverId,
      data.lat,
      data.lng,
      data.heading,
      data.speed,
    );

    // Broadcast to dispatch ops, admin, live passenger maps, and ride rooms
    this.server.to('admin:dashboard').emit('driver:location_changed', updated);
    this.server.to('drivers:live').emit('driver:location_changed', updated);
    this.server.emit('driver:location_changed', updated);

    // If driver is currently carrying a passenger in a ride, stream directly to ride room
    if (data.rideId) {
      this.server.to(`ride:${data.rideId}`).emit('driver:location_changed', updated);
    }

    return { status: 'acknowledged', timestamp: updated.updatedAt };
  }

  @SubscribeMessage('ride:send_message')
  handleRideChatMessage(
    @ConnectedSocket() _client: Socket,
    @MessageBody()
    data: {
      rideId: string;
      senderRole: 'passenger' | 'driver';
      senderName: string;
      text: string;
    },
  ) {
    if (!data?.rideId || !data?.text?.trim()) {
      return { status: 'ignored' };
    }
    const payload = {
      id: `ws-msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      rideId: data.rideId,
      senderRole: data.senderRole,
      senderName: data.senderName,
      text: data.text.trim(),
      createdAt: new Date().toISOString(),
    };
    this.server.to(`ride:${data.rideId}`).emit('ride:message', payload);
    return { status: 'sent', message: payload };
  }

  // Helper method for other services to dispatch messages
  emitToRoom(room: string, event: string, payload: any) {
    if (this.server) {
      this.server.to(room).emit(event, payload);
    }
  }

  broadcast(event: string, payload: any) {
    if (this.server) {
      this.server.emit(event, payload);
    }
  }
}
