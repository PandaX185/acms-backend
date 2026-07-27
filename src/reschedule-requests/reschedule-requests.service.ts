import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';
import { CreateRescheduleRequestDto, ResolveRescheduleDto } from './dto/reschedule-request.dto';

@Injectable()
export class RescheduleRequestsService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  async findAll(query: { status?: string; instructorId?: string }) {
    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (query.status) {
      conditions.push(`rr.status = $${idx++}`);
      params.push(query.status);
    }
    if (query.instructorId) {
      conditions.push(`l.instructor_id = $${idx++}`);
      params.push(query.instructorId);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await this.pool.query(
      `SELECT rr.id, rr.lecture_id as "lectureId", rr.requested_by as "requestedBy",
              rr.reason, rr.original_date as "originalDate", rr.original_start as "originalStart",
              rr.original_end as "originalEnd", rr.proposed_date as "proposedDate",
              rr.proposed_start as "proposedStart", rr.proposed_end as "proposedEnd",
              rr.status, rr.admin_notes as "adminNotes", rr.resolved_at as "resolvedAt",
              rr.created_at as "createdAt",
              l.lecture_number as "lectureNumber", l.scheduled_date as "lectureDate",
              l.start_time as "lectureStart", l.end_time as "lectureEnd",
              s.name as "subjectName", co.program_type as "programType",
              co.group_number as "groupNumber",
              u.first_name || ' ' || u.last_name as "requesterName",
              i.first_name || ' ' || i.last_name as "instructorName"
       FROM reschedule_requests rr
       JOIN lectures l ON l.id = rr.lecture_id
       JOIN course_offerings co ON co.id = l.course_offering_id
       JOIN subjects s ON s.id = co.subject_id
       JOIN users u ON u.id = rr.requested_by
       JOIN users i ON i.id = l.instructor_id
       ${where}
       ORDER BY rr.created_at DESC`,
      params,
    );
    return result.rows;
  }

  async findOne(id: string) {
    const result = await this.pool.query(
      `SELECT rr.*, l.lecture_number as "lectureNumber", l.scheduled_date as "lectureDate",
              l.start_time as "lectureStart", l.end_time as "lectureEnd",
              s.name as "subjectName", co.program_type as "programType",
              co.group_number as "groupNumber",
              u.first_name || ' ' || u.last_name as "requesterName",
              i.first_name || ' ' || i.last_name as "instructorName"
       FROM reschedule_requests rr
       JOIN lectures l ON l.id = rr.lecture_id
       JOIN course_offerings co ON co.id = l.course_offering_id
       JOIN subjects s ON s.id = co.subject_id
       JOIN users u ON u.id = rr.requested_by
       JOIN users i ON i.id = l.instructor_id
       WHERE rr.id = $1`,
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException('Reschedule request not found');
    return result.rows[0];
  }

  async create(dto: CreateRescheduleRequestDto, requestedBy: string) {
    // Verify lecture exists and is scheduled
    const lecture = await this.pool.query(
      `SELECT l.*, co.assigned_instructor_id as "instructorId"
       FROM lectures l
       JOIN course_offerings co ON co.id = l.course_offering_id
       WHERE l.id = $1`,
      [dto.lectureId],
    );
    if (!lecture.rows[0]) throw new NotFoundException('Lecture not found');
    if (lecture.rows[0].status !== 'scheduled') {
      throw new BadRequestException('Can only reschedule scheduled lectures');
    }

    // Check for existing pending request
    const existing = await this.pool.query(
      `SELECT id FROM reschedule_requests
       WHERE lecture_id = $1 AND status = 'pending'`,
      [dto.lectureId],
    );
    if (existing.rows[0]) {
      throw new BadRequestException('There is already a pending reschedule request for this lecture');
    }

    const l = lecture.rows[0];
    const result = await this.pool.query(
      `INSERT INTO reschedule_requests
         (lecture_id, requested_by, reason, original_date, original_start, original_end,
          proposed_date, proposed_start, proposed_end)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, lecture_id as "lectureId", status, created_at as "createdAt"`,
      [
        dto.lectureId,
        requestedBy,
        dto.reason,
        l.scheduled_date,
        l.start_time,
        l.end_time,
        dto.proposedDate || null,
        dto.proposedStart || null,
        dto.proposedEnd || null,
      ],
    );
    return result.rows[0];
  }

  async resolve(id: string, dto: ResolveRescheduleDto, resolvedBy: string) {
    const existing = await this.pool.query(
      `SELECT rr.*, l.instructor_id as "instructorId"
       FROM reschedule_requests rr
       JOIN lectures l ON l.id = rr.lecture_id
       WHERE rr.id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Reschedule request not found');
    if (existing.rows[0].status !== 'pending') {
      throw new BadRequestException('Request has already been resolved');
    }

    const request = existing.rows[0];

    // Resolve the request
    await this.pool.query(
      `UPDATE reschedule_requests
       SET status = $1, admin_notes = $2, resolved_at = NOW(), updated_at = NOW()
       WHERE id = $3`,
      [dto.decision, dto.adminNotes || null, id],
    );

    // If approved, cancel old lecture and create new one
    if (dto.decision === 'approved') {
      const newDate = dto.newDate || request.proposed_date;
      const newStart = dto.newStart || request.proposed_start;
      const newEnd = dto.newEnd || request.proposed_end;

      if (!newDate || !newStart || !newEnd) {
        throw new BadRequestException('Approved reschedule requires new date/time');
      }

      // Check for conflicts with the new time (exclude cancelled lectures)
      const conflict = await this.pool.query(
        `SELECT id FROM lectures
         WHERE instructor_id = $1
           AND scheduled_date = $2
           AND start_time < $4
           AND end_time > $3
           AND status != 'cancelled'
           AND id != $5`,
        [request.instructorId, newDate, newStart, newEnd, request.lecture_id],
      );

      if (conflict.rows.length > 0) {
        throw new BadRequestException('Approved time conflicts with another lecture');
      }

      // Cancel the old lecture
      await this.pool.query(
        `UPDATE lectures SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
        [request.lecture_id],
      );

      // Create a new lecture at the new date/time
      const lectureNum = await this.pool.query(
        `SELECT lecture_number FROM lectures WHERE id = $1`,
        [request.lecture_id],
      );

      await this.pool.query(
        `INSERT INTO lectures
           (course_offering_id, instructor_id, lecture_number, scheduled_date, start_time, end_time, status)
         SELECT course_offering_id, instructor_id, lecture_number, $1, $2, $3, 'scheduled'
         FROM lectures WHERE id = $4`,
        [newDate, newStart, newEnd, request.lecture_id],
      );
    }

    return { success: true, decision: dto.decision };
  }

  async getMyRequests(instructorId: string) {
    return this.findAll({ instructorId });
  }
}
