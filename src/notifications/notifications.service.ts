import { Injectable } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';

@Injectable()
export class NotificationsService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  async findAll(userId: string, unreadOnly?: boolean) {
    const conditions = [`n.user_id = $1`];
    const params: any[] = [userId];
    let idx = 2;

    if (unreadOnly) {
      conditions.push(`n.read_at IS NULL`);
    }

    const result = await this.pool.query(
      `SELECT n.id, n.type, n.title, n.message, n.metadata,
              n.read_at as "readAt", n.created_at as "createdAt"
       FROM notifications n
       WHERE ${conditions.join(' AND ')}
       ORDER BY n.created_at DESC
       LIMIT 100`,
      params,
    );
    return result.rows;
  }

  async getUnreadCount(userId: string) {
    const result = await this.pool.query(
      `SELECT count(*)::int as count FROM notifications
       WHERE user_id = $1 AND read_at IS NULL`,
      [userId],
    );
    return { count: result.rows[0]?.count || 0 };
  }

  async create(userId: string, type: string, title: string, message: string, metadata?: any) {
    const result = await this.pool.query(
      `INSERT INTO notifications (user_id, type, title, message, metadata)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, type, title, message, metadata, created_at as "createdAt"`,
      [userId, type, title, message, metadata ? JSON.stringify(metadata) : null],
    );
    return result.rows[0];
  }

  async markAsRead(id: string, userId: string) {
    const result = await this.pool.query(
      `UPDATE notifications SET read_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING id, read_at as "readAt"`,
      [id, userId],
    );
    if (!result.rows[0]) return null;
    return result.rows[0];
  }

  async markAllAsRead(userId: string) {
    await this.pool.query(
      `UPDATE notifications SET read_at = NOW()
       WHERE user_id = $1 AND read_at IS NULL`,
      [userId],
    );
    return { success: true };
  }
}
