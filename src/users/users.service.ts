import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Pool } from 'pg';
import { hash } from 'argon2';

@Injectable()
export class UsersService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  private async query(text: string, params?: any[]) {
    const result = await this.pool.query(text, params);
    return result.rows;
  }

  async findAll(query: {
    page?: number;
    limit?: number;
    role?: string;
    status?: string;
    search?: string;
  }) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (query.role) {
      conditions.push(`role = $${idx++}`);
      params.push(query.role);
    }
    if (query.status) {
      conditions.push(`status = $${idx++}`);
      params.push(query.status);
    }
    if (query.search) {
      conditions.push(
        `(first_name ILIKE $${idx} OR last_name ILIKE $${idx} OR email ILIKE $${idx})`,
      );
      params.push(`%${query.search}%`);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [data, countResult] = await Promise.all([
      this.query(
        `SELECT id, email, first_name as "firstName", last_name as "lastName",
                role, status, created_at as "createdAt"
         FROM users ${where}
         ORDER BY created_at
         LIMIT $${idx++} OFFSET $${idx++}`,
        [...params, limit, offset],
      ),
      this.query(
        `SELECT count(*)::int as count FROM users ${where}`,
        params,
      ),
    ]);

    return {
      data,
      meta: { page, limit, total: countResult[0]?.count || 0 },
    };
  }

  async findOne(id: string) {
    const rows = await this.query(
      `SELECT id, email, first_name as "firstName", last_name as "lastName",
              role, status, created_at as "createdAt", updated_at as "updatedAt"
       FROM users WHERE id = $1`,
      [id],
    );
    if (!rows[0]) throw new NotFoundException('User not found');
    return rows[0];
  }

  async create(dto: CreateUserDto) {
    const existing = await this.query(
      `SELECT id FROM users WHERE email = $1`,
      [dto.email],
    );
    if (existing.length > 0) throw new ConflictException('Email already exists');

    const passwordHash = await hash(dto.password);
    const rows = await this.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, first_name as "firstName", last_name as "lastName",
                 role, status, created_at as "createdAt"`,
      [dto.email, passwordHash, dto.firstName, dto.lastName, dto.role],
    );
    return rows[0];
  }

  async update(id: string, dto: UpdateUserDto) {
    const existing = await this.query(`SELECT * FROM users WHERE id = $1`, [id]);
    if (!existing[0]) throw new NotFoundException('User not found');

    if (dto.email && dto.email !== existing[0].email) {
      const taken = await this.query(
        `SELECT id FROM users WHERE email = $1`,
        [dto.email],
      );
      if (taken.length > 0) throw new ConflictException('Email already exists');
    }

    const sets: string[] = ['updated_at = NOW()'];
    const params: any[] = [];
    let idx = 1;

    if (dto.email) { sets.push(`email = $${idx++}`); params.push(dto.email); }
    if (dto.firstName) { sets.push(`first_name = $${idx++}`); params.push(dto.firstName); }
    if (dto.lastName) { sets.push(`last_name = $${idx++}`); params.push(dto.lastName); }
    if (dto.role) { sets.push(`role = $${idx++}`); params.push(dto.role); }
    if (dto.status) { sets.push(`status = $${idx++}`); params.push(dto.status); }
    if (dto.password) {
      sets.push(`password_hash = $${idx++}`);
      params.push(await hash(dto.password));
    }

    params.push(id);
    const rows = await this.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${idx}
       RETURNING id, email, first_name as "firstName", last_name as "lastName",
                 role, status, created_at as "createdAt", updated_at as "updatedAt"`,
      params,
    );
    return rows[0];
  }

  async remove(id: string) {
    const existing = await this.query(`SELECT id FROM users WHERE id = $1`, [id]);
    if (!existing[0]) throw new NotFoundException('User not found');

    await this.query(
      `UPDATE users SET status = 'inactive', updated_at = NOW() WHERE id = $1`,
      [id],
    );
    return { success: true };
  }
}
