import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';
import { CreateAvailabilityDto, UpdateAvailabilityDto } from './dto/availability.dto';

@Injectable()
export class AvailabilityService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  async findAll(query: { instructorId?: string; dayOfWeek?: string }) {
    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (query.instructorId) {
      conditions.push(`ia.instructor_id = $${idx++}`);
      params.push(query.instructorId);
    }
    if (query.dayOfWeek !== undefined) {
      conditions.push(`ia.day_of_week = $${idx++}`);
      params.push(parseInt(query.dayOfWeek));
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await this.pool.query(
      `SELECT ia.id, ia.instructor_id as "instructorId", ia.day_of_week as "dayOfWeek",
              ia.start_time as "startTime", ia.end_time as "endTime",
              ia.created_at as "createdAt", ia.updated_at as "updatedAt",
              u.first_name || ' ' || u.last_name as "instructorName"
       FROM instructor_availability ia
       JOIN users u ON u.id = ia.instructor_id
       ${where}
       ORDER BY ia.day_of_week, ia.start_time`,
      params,
    );

    return result.rows;
  }

  async findByInstructor(instructorId: string) {
    const result = await this.pool.query(
      `SELECT id, day_of_week as "dayOfWeek", start_time as "startTime",
              end_time as "endTime", created_at as "createdAt", updated_at as "updatedAt"
       FROM instructor_availability
       WHERE instructor_id = $1
       ORDER BY day_of_week, start_time`,
      [instructorId],
    );
    return result.rows;
  }

  async create(dto: CreateAvailabilityDto) {
    // Validate start < end
    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    // Check overlap with existing slots for same instructor + day
    await this.checkOverlap(dto.instructorId, dto.dayOfWeek, dto.startTime, dto.endTime);

    const result = await this.pool.query(
      `INSERT INTO instructor_availability (instructor_id, day_of_week, start_time, end_time)
       VALUES ($1, $2, $3, $4)
       RETURNING id, instructor_id as "instructorId", day_of_week as "dayOfWeek",
                 start_time as "startTime", end_time as "endTime",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [dto.instructorId, dto.dayOfWeek, dto.startTime, dto.endTime],
    );

    return result.rows[0];
  }

  async update(id: string, dto: UpdateAvailabilityDto) {
    const existing = await this.pool.query(
      `SELECT * FROM instructor_availability WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Availability slot not found');

    const instructorId = existing.rows[0].instructor_id;

    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    // Check overlap, excluding this slot
    await this.checkOverlap(
      instructorId,
      dto.dayOfWeek,
      dto.startTime,
      dto.endTime,
      id,
    );

    const result = await this.pool.query(
      `UPDATE instructor_availability
       SET day_of_week = $1, start_time = $2, end_time = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING id, instructor_id as "instructorId", day_of_week as "dayOfWeek",
                 start_time as "startTime", end_time as "endTime",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [dto.dayOfWeek, dto.startTime, dto.endTime, id],
    );

    return result.rows[0];
  }

  async remove(id: string) {
    const existing = await this.pool.query(
      `SELECT id FROM instructor_availability WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Availability slot not found');

    await this.pool.query(`DELETE FROM instructor_availability WHERE id = $1`, [id]);
    return { success: true };
  }

  private async checkOverlap(
    instructorId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    excludeId?: string,
  ) {
    const params: any[] = [instructorId, dayOfWeek, startTime, endTime];
    let excludeClause = '';
    if (excludeId) {
      excludeClause = `AND id != $5`;
      params.push(excludeId);
    }

    const result = await this.pool.query(
      `SELECT id FROM instructor_availability
       WHERE instructor_id = $1
         AND day_of_week = $2
         AND start_time < $4
         AND end_time > $3
         ${excludeClause}`,
      params,
    );

    if (result.rows.length > 0) {
      throw new ConflictException(
        'This time slot overlaps with an existing availability slot for this instructor',
      );
    }
  }
}
