import { Injectable } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { DatabaseService } from '../database/database.service';

@WebSocketGateway({ cors: { origin: true } })
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly db: DatabaseService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = client.handshake.auth?.token as string;
      const payload = await this.jwtService.verifyAsync<{ sub: string }>(token, {
        secret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret',
      });
      client.data.userId = payload.sub;
      client.join(payload.sub);
      await this.db.query("UPDATE users SET status = 'online', updated_at = now() WHERE id = $1", [payload.sub]);
      await this.broadcastPresence(payload.sub, 'online');
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket): void {
    const userId = client.data.userId as string | undefined;
    if (!userId) return;
    this.db
      .query("UPDATE users SET status = 'offline', updated_at = now() WHERE id = $1", [userId])
      .then(() => this.broadcastPresence(userId, 'offline'))
      .catch((err) => console.error('presence offline failed:', err.message));
  }

  @SubscribeMessage('presence:update')
  async handlePresence(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { status: string },
  ): Promise<void> {
    const userId = client.data.userId as string;
    await this.db.query('UPDATE users SET status = $1, updated_at = now() WHERE id = $2', [body.status, userId]);
    await this.broadcastPresence(userId, body.status);
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(userId).emit(event, payload);
  }

  private async broadcastPresence(userId: string, status: string): Promise<void> {
    const friends = await this.db.query(
      `SELECT user_id, friend_id FROM friendships WHERE status = 'accepted' AND (user_id = $1 OR friend_id = $1)`,
      [userId],
    );
    const friendIds = friends.rows.map((row) => (row.user_id === userId ? row.friend_id : row.user_id));
    const payload = { userId, status };
    this.server.to([...friendIds, userId]).emit('presence:changed', payload);
  }
}
