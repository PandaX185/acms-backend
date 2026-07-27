import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';
import { CreateLectureDto, UpdateLectureDto, BulkGenerateDto } from './dto/lecture.dto';

@Injectable()
export class LecturesService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  async findAll(query: {
    courseOfferingId?: string;
    instructorId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    month?: string;
  }) {
    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (query.courseOfferingId) {
      conditions.push(`l.course_offering_id = $${idx++}`);
      params.push(query.courseOfferingId);
    }
    if (query.instructorId) {
      conditions.push(`l.instructor_id = $${idx++}`);
      params.push(query.instructorId);
    }
    if (query.status) {
      conditions.push(`l.status = $${idx++}`);
      params.push(query.status);
    }
    if (query.month) {
      // month format: YYYY-MM
      conditions.push(`l.scheduled_date >= $${idx++}`);
      params.push(`${query.month}-01`);
      conditions.push(`l.scheduled_date < ($${idx - 1}::date + interval '1 month')`);
    } else {
      if (query.startDate) {
        conditions.push(`l.scheduled_date >= $${idx++}`);
        params.push(query.startDate);
      }
      if (query.endDate) {
        conditions.push(`l.scheduled_date <= $${idx++}`);
        params.push(query.endDate);
      }
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await this.pool.query(
      `SELECT l.id, l.course_offering_id as "courseOfferingId",
              l.instructor_id as "instructorId",
              l.lecture_number as "lectureNumber",
              l.scheduled_date as "scheduledDate",
              l.start_time as "startTime", l.end_time as "endTime",
              l.status, l.created_at as "createdAt", l.updated_at as "updatedAt",
              s.name as "subjectName",
              co.program_type as "programType", co.language,
              co.group_number as "groupNumber",
              u.first_name || ' ' || u.last_name as "instructorName"
       FROM lectures l
       JOIN course_offerings co ON co.id = l.course_offering_id
       JOIN subjects s ON s.id = co.subject_id
       JOIN users u ON u.id = l.instructor_id
       ${where}
       ORDER BY l.scheduled_date, l.start_time`,
      params,
    );

    return result.rows;
  }

  async findOne(id: string) {
    const result = await this.pool.query(
      `SELECT l.id, l.course_offering_id as "courseOfferingId",
              l.instructor_id as "instructorId",
              l.lecture_number as "lectureNumber",
              l.scheduled_date as "scheduledDate",
              l.start_time as "startTime", l.end_time as "endTime",
              l.status, l.created_at as "createdAt", l.updated_at as "updatedAt",
              s.name as "subjectName",
              co.program_type as "programType", co.language,
              co.group_number as "groupNumber",
              u.first_name || ' ' || u.last_name as "instructorName"
       FROM lectures l
       JOIN course_offerings co ON co.id = l.course_offering_id
       JOIN subjects s ON s.id = co.subject_id
       JOIN users u ON u.id = l.instructor_id
       WHERE l.id = $1`,
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException('Lecture not found');
    return result.rows[0];
  }

  async create(dto: CreateLectureDto) {
    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    // Check instructor doesn't have overlapping lecture on same date
    await this.checkOverlap(dto.instructorId, dto.scheduledDate, dto.startTime, dto.endTime);

    const result = await this.pool.query(
      `INSERT INTO lectures
         (course_offering_id, instructor_id, lecture_number, scheduled_date, start_time, end_time, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, course_offering_id as "courseOfferingId", instructor_id as "instructorId",
                 lecture_number as "lectureNumber", scheduled_date as "scheduledDate",
                 start_time as "startTime", end_time as "endTime", status,
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [
        dto.courseOfferingId,
        dto.instructorId,
        dto.lectureNumber,
        dto.scheduledDate,
        dto.startTime,
        dto.endTime,
        dto.status || 'scheduled',
      ],
    );
    return result.rows[0];
  }

  async update(id: string, dto: UpdateLectureDto) {
    const existing = await this.pool.query(
      `SELECT * FROM lectures WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Lecture not found');

    if (dto.startTime && dto.endTime && dto.startTime >= dto.endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    const instructorId = dto.instructorId || existing.rows[0].instructor_id;
    const date = dto.scheduledDate || existing.rows[0].scheduled_date;
    const start = dto.startTime || existing.rows[0].start_time;
    const end = dto.endTime || existing.rows[0].end_time;

    await this.checkOverlap(instructorId, date, start, end, id);

    const sets: string[] = ['updated_at = NOW()'];
    const params: any[] = [];
    let idx = 1;

    if (dto.instructorId) { sets.push(`instructor_id = $${idx++}`); params.push(dto.instructorId); }
    if (dto.scheduledDate) { sets.push(`scheduled_date = $${idx++}`); params.push(dto.scheduledDate); }
    if (dto.startTime) { sets.push(`start_time = $${idx++}`); params.push(dto.startTime); }
    if (dto.endTime) { sets.push(`end_time = $${idx++}`); params.push(dto.endTime); }
    if (dto.status) { sets.push(`status = $${idx++}`); params.push(dto.status); }
    params.push(id);

    const result = await this.pool.query(
      `UPDATE lectures SET ${sets.join(', ')} WHERE id = $${idx}
       RETURNING id, course_offering_id as "courseOfferingId", instructor_id as "instructorId",
                 lecture_number as "lectureNumber", scheduled_date as "scheduledDate",
                 start_time as "startTime", end_time as "endTime", status,
                 created_at as "createdAt", updated_at as "updatedAt"`,
      params,
    );
    return result.rows[0];
  }

  async remove(id: string) {
    const existing = await this.pool.query(
      `SELECT id FROM lectures WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Lecture not found');

    await this.pool.query(`DELETE FROM lectures WHERE id = $1`, [id]);
    return { success: true };
  }

  async bulkGenerate(dto: BulkGenerateDto) {
    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    const interval = dto.intervalDays || 7;
    const lectures: any[] = [];

    // Get existing lecture count for this offering to start numbering
    const countResult = await this.pool.query(
      `SELECT COALESCE(MAX(lecture_number), 0) as max_num
       FROM lectures WHERE course_offering_id = $1`,
      [dto.courseOfferingId],
    );
    let nextNumber = (countResult.rows[0]?.max_num || 0) + 1;

    for (let i = 0; i < dto.lectureCount; i++) {
      const date = new Date(dto.startDate);
      date.setDate(date.getDate() + i * interval);
      const dateStr = date.toISOString().split('T')[0];

      // Check overlap
      const overlap = await this.pool.query(
        `SELECT id FROM lectures
         WHERE instructor_id = $1 AND scheduled_date = $2
           AND start_time < $4 AND end_time > $3`,
        [dto.instructorId, dateStr, dto.startTime, dto.endTime],
      );

      if (overlap.rows.length > 0) {
        // Skip this lecture (conflict) but continue
        continue;
      }

      const result = await this.pool.query(
        `INSERT INTO lectures
           (course_offering_id, instructor_id, lecture_number, scheduled_date, start_time, end_time)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, lecture_number as "lectureNumber", scheduled_date as "scheduledDate",
                   start_time as "startTime", end_time as "endTime", status`,
        [dto.courseOfferingId, dto.instructorId, nextNumber, dateStr, dto.startTime, dto.endTime],
      );

      lectures.push(result.rows[0]);
      nextNumber++;
    }

    return {
      generated: lectures.length,
      skipped: dto.lectureCount - lectures.length,
      lectures,
    };
  }

  private async checkOverlap(
    instructorId: string,
    scheduledDate: string,
    startTime: string,
    endTime: string,
    excludeId?: string,
  ) {
    const params: any[] = [instructorId, scheduledDate, startTime, endTime];
    let excludeClause = '';
    if (excludeId) {
      excludeClause = `AND id != $5`;
      params.push(excludeId);
    }

    const result = await this.pool.query(
      `SELECT id, lecture_number as "lectureNumber", start_time as "startTime", end_time as "endTime"
       FROM lectures
       WHERE instructor_id = $1
         AND scheduled_date = $2
         AND start_time < $4
         AND end_time > $3
         AND status != 'cancelled'
         ${excludeClause}`,
      params,
    );

    if (result.rows.length > 0) {
      throw new BadRequestException(
        `Instructor already has a lecture scheduled at this time (lecture #${result.rows[0].lectureNumber}, ${result.rows[0].startTime}–${result.rows[0].endTime})`,
      );
    }
  }
}
