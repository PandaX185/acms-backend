import { Injectable, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';

@Injectable()
export class InstructorService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  async getMyAvailability(instructorId: string) {
    const result = await this.pool.query(
      `SELECT id, day_of_week as "dayOfWeek", start_time as "startTime", end_time as "endTime"
       FROM instructor_availability
       WHERE instructor_id = $1
       ORDER BY
         CASE day_of_week
           WHEN 'sunday' THEN 1 WHEN 'monday' THEN 2 WHEN 'tuesday' THEN 3
           WHEN 'wednesday' THEN 4 WHEN 'thursday' THEN 5 WHEN 'friday' THEN 6
           WHEN 'saturday' THEN 7
         END`,
      [instructorId],
    );
    return result.rows;
  }

  async getMyLectures(instructorId: string, status?: string) {
    const conditions = [`l.instructor_id = $1`, `l.status != 'cancelled'`];
    const params: any[] = [instructorId];
    let idx = 2;

    if (status) {
      conditions.push(`l.status = $${idx++}`);
      params.push(status);
    }

    const result = await this.pool.query(
      `SELECT l.id, l.lecture_number as "lectureNumber", l.scheduled_date as "scheduledDate",
              l.start_time as "startTime", l.end_time as "endTime", l.status,
              s.name as "subjectName", co.program_type as "programType",
              co.language, co.group_number as "groupNumber",
              co.delivery_type as "deliveryType", co.semester
       FROM lectures l
       JOIN course_offerings co ON co.id = l.course_offering_id
       JOIN subjects s ON s.id = co.subject_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY l.scheduled_date, l.start_time`,
      params,
    );
    return result.rows;
  }

  async getMyOfferings(instructorId: string) {
    const result = await this.pool.query(
      `SELECT co.id, co.program_type as "programType", co.language,
              co.group_number as "groupNumber", co.delivery_type as "deliveryType",
              co.semester, s.name as "subjectName",
              (SELECT count(*)::int FROM lectures l
               WHERE l.course_offering_id = co.id AND l.status = 'scheduled') as "scheduledLectures",
              (SELECT count(*)::int FROM lectures l
               WHERE l.course_offering_id = co.id AND l.status = 'completed') as "completedLectures"
       FROM course_offerings co
       JOIN subjects s ON s.id = co.subject_id
       WHERE co.assigned_instructor_id = $1
       ORDER BY s.name, co.program_type`,
      [instructorId],
    );
    return result.rows;
  }

  async getMyProfile(instructorId: string) {
    const result = await this.pool.query(
      `SELECT id, email, first_name as "firstName", last_name as "lastName",
              phone, role, created_at as "createdAt"
       FROM users WHERE id = $1`,
      [instructorId],
    );
    if (!result.rows[0]) throw new NotFoundException('Instructor not found');
    return result.rows[0];
  }
}
