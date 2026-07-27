import { Injectable, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';
import { ProposeScheduleDto, CheckConflictsDto } from './dto/scheduling.dto';

export interface ProposedLecture {
  date: string;
  startTime: string;
  endTime: string;
  dayOfWeek: string;
  isAvailable: boolean;
  conflictReason?: string;
}

@Injectable()
export class SchedulingService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  /**
   * Propose a schedule for a course offering based on instructor availability.
   * Returns available slots across the semester, checking for conflicts.
   */
  async proposeSchedule(dto: ProposeScheduleDto) {
    // Validate the offering exists and has an instructor
    const offering = await this.pool.query(
      `SELECT co.*, s.name as "subjectName"
       FROM course_offerings co
       JOIN subjects s ON s.id = co.subject_id
       WHERE co.id = $1`,
      [dto.courseOfferingId],
    );
    if (!offering.rows[0]) throw new BadRequestException('Course offering not found');

    if (dto.instructorId !== offering.rows[0].assigned_instructor_id) {
      throw new BadRequestException('Instructor does not match the offering assignment');
    }

    // Get instructor availability slots
    const availability = await this.pool.query(
      `SELECT day_of_week as "dayOfWeek", start_time as "startTime", end_time as "endTime"
       FROM instructor_availability
       WHERE instructor_id = $1`,
      [dto.instructorId],
    );

    if (availability.rows.length === 0) {
      throw new BadRequestException('Instructor has no availability slots defined');
    }

    // Get existing lectures for this instructor in the semester range
    const existingLectures = await this.pool.query(
      `SELECT scheduled_date as "date", start_time as "startTime", end_time as "endTime",
              course_offering_id as "courseOfferingId", lecture_number as "lectureNumber"
       FROM lectures
       WHERE instructor_id = $1
         AND scheduled_date >= $2
         AND scheduled_date <= $3
         AND status != 'cancelled'`,
      [dto.instructorId, dto.semesterStart, dto.semesterEnd],
    );

    // Get other offerings' lectures for the same instructor
    const otherOfferingLectures = existingLectures.rows.filter(
      (l) => l.courseOfferingId !== dto.courseOfferingId,
    );

    // Generate proposed dates based on availability
    const proposals: ProposedLecture[] = [];
    const startDate = new Date(dto.semesterStart);
    const endDate = new Date(dto.semesterEnd);
    const maxLectures = dto.maxLectures || 30;

    // Parse start time to compute end time based on hours
    const [startH, startM] = dto.preferredStartTime.split(':').map(Number);
    const endMinutes = startH * 60 + startM + dto.hoursPerLecture * 60;
    const endH = Math.floor(endMinutes / 60);
    const endM = endMinutes % 60;
    const computedEndTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

    // Build availability map: day_of_week -> [slots]
    const availMap: Record<string, Array<{ startTime: string; endTime: string }>> = {};
    for (const slot of availability.rows) {
      if (!availMap[slot.dayOfWeek]) availMap[slot.dayOfWeek] = [];
      availMap[slot.dayOfWeek].push({ startTime: slot.startTime, endTime: slot.endTime });
    }

    // Iterate through each day in the semester
    const current = new Date(startDate);
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

    while (current <= endDate && proposals.length < maxLectures) {
      const dayOfWeek = dayNames[current.getDay()];
      const dateStr = current.toISOString().split('T')[0];

      const daySlots = availMap[dayOfWeek] || [];

      for (const slot of daySlots) {
        if (proposals.length >= maxLectures) break;

        // Check if the preferred time falls within this availability slot
        if (dto.preferredStartTime >= slot.startTime && computedEndTime <= slot.endTime) {
          // Check for conflicts with existing lectures (same instructor, overlapping time)
          const conflict = this.findConflict(
            dateStr,
            dto.preferredStartTime,
            computedEndTime,
            existingLectures.rows,
            dto.courseOfferingId,
          );

          proposals.push({
            date: dateStr,
            startTime: dto.preferredStartTime,
            endTime: computedEndTime,
            dayOfWeek,
            isAvailable: !conflict,
            conflictReason: conflict || undefined,
          });
          break; // One lecture per day max
        }
      }

      current.setDate(current.getDate() + 1);
    }

    return {
      offering: {
        id: offering.rows[0].id,
        subjectName: offering.rows[0].subjectName,
        programType: offering.rows[0].program_type,
        language: offering.rows[0].language,
        groupNumber: offering.rows[0].group_number,
      },
      instructorId: dto.instructorId,
      semesterStart: dto.semesterStart,
      semesterEnd: dto.semesterEnd,
      totalProposed: proposals.length,
      availableCount: proposals.filter((p) => p.isAvailable).length,
      conflictCount: proposals.filter((p) => !p.isAvailable).length,
      proposals,
    };
  }

  /**
   * Check conflicts for a specific instructor + date + time range.
   */
  async checkConflicts(dto: CheckConflictsDto) {
    const result = await this.pool.query(
      `SELECT l.id, l.scheduled_date as "date", l.start_time as "startTime", l.end_time as "endTime",
              l.course_offering_id as "courseOfferingId", l.lecture_number as "lectureNumber",
              l.status, s.name as "subjectName",
              co.program_type as "programType", co.group_number as "groupNumber"
       FROM lectures l
       JOIN course_offerings co ON co.id = l.course_offering_id
       JOIN subjects s ON s.id = co.subject_id
       WHERE l.instructor_id = $1
         AND l.scheduled_date = $2
         AND l.start_time < $4
         AND l.end_time > $3
         AND l.status != 'cancelled'
         ${dto.excludeLectureId ? 'AND l.id != $5' : ''}`,
      dto.excludeLectureId
        ? [dto.instructorId, dto.date, dto.startTime, dto.endTime, dto.excludeLectureId]
        : [dto.instructorId, dto.date, dto.startTime, dto.endTime],
    );

    return {
      hasConflict: result.rows.length > 0,
      conflicts: result.rows,
    };
  }

  /**
   * Get instructor's availability-based weekly schedule overview.
   */
  async getInstructorSchedule(instructorId: string, semesterStart?: string, semesterEnd?: string) {
    // Get availability slots
    const availability = await this.pool.query(
      `SELECT day_of_week as "dayOfWeek", start_time as "startTime", end_time as "endTime"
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

    // Get existing lectures
    let lecturesQuery = `
      SELECT l.id, l.scheduled_date as "date", l.start_time as "startTime", l.end_time as "endTime",
             l.lecture_number as "lectureNumber", l.status,
             s.name as "subjectName", co.program_type as "programType",
             co.group_number as "groupNumber"
      FROM lectures l
      JOIN course_offerings co ON co.id = l.course_offering_id
      JOIN subjects s ON s.id = co.subject_id
      WHERE l.instructor_id = $1 AND l.status != 'cancelled'`;
    const params: any[] = [instructorId];
    let idx = 2;

    if (semesterStart) {
      lecturesQuery += ` AND l.scheduled_date >= $${idx++}`;
      params.push(semesterStart);
    }
    if (semesterEnd) {
      lecturesQuery += ` AND l.scheduled_date <= $${idx++}`;
      params.push(semesterEnd);
    }

    lecturesQuery += ` ORDER BY l.scheduled_date, l.start_time`;
    const lectures = await this.pool.query(lecturesQuery, params);

    // Get assigned offerings
    const offerings = await this.pool.query(
      `SELECT co.id, co.program_type as "programType", co.language,
              co.group_number as "groupNumber", co.delivery_type as "deliveryType",
              s.name as "subjectName"
       FROM course_offerings co
       JOIN subjects s ON s.id = co.subject_id
       WHERE co.assigned_instructor_id = $1`,
      [instructorId],
    );

    return {
      availability: availability.rows,
      lectures: lectures.rows,
      offerings: offerings.rows,
    };
  }

  private findConflict(
    date: string,
    startTime: string,
    endTime: string,
    existingLectures: any[],
    excludeOfferingId: string,
  ): string | null {
    for (const lecture of existingLectures) {
      if (lecture.date === date && lecture.startTime < endTime && lecture.endTime > startTime) {
        if (lecture.courseOfferingId === excludeOfferingId) {
          return `Conflict with this offering's lecture #${lecture.lectureNumber}`;
        }
        return `Conflict with another offering's lecture #${lecture.lectureNumber} (${lecture.startTime}–${lecture.endTime})`;
      }
    }
    return null;
  }
}
