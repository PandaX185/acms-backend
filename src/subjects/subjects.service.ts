import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';
import { CreateSubjectDto } from './dto/create-subject.dto';
import { UpdateSubjectDto } from './dto/update-subject.dto';

@Injectable()
export class SubjectsService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  async findAll(query: {
    page?: number;
    limit?: number;
    search?: string;
    archived?: string;
  }) {
    const page = query.page || 1;
    const limit = query.limit || 50;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (query.search) {
      conditions.push(`name ILIKE $${idx++}`);
      params.push(`%${query.search}%`);
    }
    if (query.archived === 'true') {
      conditions.push(`archived_at IS NOT NULL`);
    } else if (query.archived === 'false') {
      conditions.push(`archived_at IS NULL`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [data, countResult] = await Promise.all([
      this.pool.query(
        `SELECT id, name, archived_at as "archivedAt",
                created_at as "createdAt", updated_at as "updatedAt"
         FROM subjects ${where}
         ORDER BY name
         LIMIT $${idx++} OFFSET $${idx++}`,
        [...params, limit, offset],
      ),
      this.pool.query(
        `SELECT count(*)::int as count FROM subjects ${where}`,
        params,
      ),
    ]);

    return {
      data: data.rows,
      meta: { page, limit, total: countResult.rows[0]?.count || 0 },
    };
  }

  async findOne(id: string) {
    const result = await this.pool.query(
      `SELECT id, name, archived_at as "archivedAt",
              created_at as "createdAt", updated_at as "updatedAt"
       FROM subjects WHERE id = $1`,
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException('Subject not found');
    return result.rows[0];
  }

  async create(dto: CreateSubjectDto) {
    const existing = await this.pool.query(
      `SELECT id FROM subjects WHERE name = $1`,
      [dto.name],
    );
    if (existing.rows.length > 0) {
      throw new ConflictException('Subject name already exists');
    }

    const result = await this.pool.query(
      `INSERT INTO subjects (name) VALUES ($1)
       RETURNING id, name, archived_at as "archivedAt",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [dto.name],
    );
    return result.rows[0];
  }

  async update(id: string, dto: UpdateSubjectDto) {
    const existing = await this.pool.query(
      `SELECT * FROM subjects WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Subject not found');

    if (dto.name && dto.name !== existing.rows[0].name) {
      const taken = await this.pool.query(
        `SELECT id FROM subjects WHERE name = $1 AND id != $2`,
        [dto.name, id],
      );
      if (taken.rows.length > 0) {
        throw new ConflictException('Subject name already exists');
      }
    }

    const sets: string[] = ['updated_at = NOW()'];
    const params: any[] = [];
    let idx = 1;

    if (dto.name) { sets.push(`name = $${idx++}`); params.push(dto.name); }
    params.push(id);

    const result = await this.pool.query(
      `UPDATE subjects SET ${sets.join(', ')} WHERE id = $${idx}
       RETURNING id, name, archived_at as "archivedAt",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      params,
    );
    return result.rows[0];
  }

  async archive(id: string) {
    const existing = await this.pool.query(
      `SELECT * FROM subjects WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Subject not found');

    const result = await this.pool.query(
      `UPDATE subjects SET archived_at = NOW(), updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, archived_at as "archivedAt",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [id],
    );
    return result.rows[0];
  }

  async unarchive(id: string) {
    const existing = await this.pool.query(
      `SELECT * FROM subjects WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Subject not found');

    const result = await this.pool.query(
      `UPDATE subjects SET archived_at = NULL, updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, archived_at as "archivedAt",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [id],
    );
    return result.rows[0];
  }

  async remove(id: string) {
    const existing = await this.pool.query(
      `SELECT id FROM subjects WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Subject not found');

    await this.pool.query(`DELETE FROM subjects WHERE id = $1`, [id]);
    return { success: true };
  }
}
