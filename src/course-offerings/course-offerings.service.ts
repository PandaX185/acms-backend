import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_POOL } from '../database/database.module';
import { Pool } from 'pg';
import { CreateCourseOfferingDto, UpdateCourseOfferingDto } from './dto/course-offering.dto';

@Injectable()
export class CourseOfferingsService {
  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  async findAll(query: {
    page?: number;
    limit?: number;
    subjectId?: string;
    programType?: string;
    language?: string;
    deliveryType?: string;
    instructorId?: string;
    search?: string;
  }) {
    const page = query.page || 1;
    const limit = query.limit || 50;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (query.subjectId) {
      conditions.push(`co.subject_id = $${idx++}`);
      params.push(query.subjectId);
    }
    if (query.programType) {
      conditions.push(`co.program_type = $${idx++}`);
      params.push(query.programType);
    }
    if (query.language) {
      conditions.push(`co.language = $${idx++}`);
      params.push(query.language);
    }
    if (query.deliveryType) {
      conditions.push(`co.delivery_type = $${idx++}`);
      params.push(query.deliveryType);
    }
    if (query.instructorId) {
      conditions.push(`co.assigned_instructor_id = $${idx++}`);
      params.push(query.instructorId);
    }
    if (query.search) {
      conditions.push(`(s.name ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx})`);
      params.push(`%${query.search}%`);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [data, countResult] = await Promise.all([
      this.pool.query(
        `SELECT co.id, co.subject_id as "subjectId", s.name as "subjectName",
                co.program_type as "programType", co.language,
                co.group_number as "groupNumber", co.delivery_type as "deliveryType",
                co.semester, co.assigned_instructor_id as "assignedInstructorId",
                u.first_name || ' ' || u.last_name as "instructorName",
                co.created_at as "createdAt", co.updated_at as "updatedAt"
         FROM course_offerings co
         JOIN subjects s ON s.id = co.subject_id
         LEFT JOIN users u ON u.id = co.assigned_instructor_id
         ${where}
         ORDER BY s.name, co.program_type, co.group_number
         LIMIT $${idx++} OFFSET $${idx++}`,
        [...params, limit, offset],
      ),
      this.pool.query(
        `SELECT count(*)::int as count
         FROM course_offerings co
         JOIN subjects s ON s.id = co.subject_id
         LEFT JOIN users u ON u.id = co.assigned_instructor_id
         ${where}`,
        params,
      ),
    ]);

    return {
      data: data.rows,
      meta: { page, limit, total: countResult.rows[0]?.count || 0 },
    };
  }

  async findMine(userId: string) {
    const result = await this.pool.query(
      `SELECT co.id, co.subject_id as "subjectId", s.name as "subjectName",
              co.program_type as "programType", co.language,
              co.group_number as "groupNumber", co.delivery_type as "deliveryType",
              co.semester, co.assigned_instructor_id as "assignedInstructorId",
              u.first_name || ' ' || u.last_name as "instructorName",
              co.created_at as "createdAt", co.updated_at as "updatedAt"
       FROM course_offerings co
       JOIN subjects s ON s.id = co.subject_id
       LEFT JOIN users u ON u.id = co.assigned_instructor_id
       WHERE co.assigned_instructor_id = $1
       ORDER BY s.name, co.program_type, co.group_number`,
      [userId],
    );
    return result.rows;
  }

  async findOne(id: string) {
    const result = await this.pool.query(
      `SELECT co.id, co.subject_id as "subjectId", s.name as "subjectName",
              co.program_type as "programType", co.language,
              co.group_number as "groupNumber", co.delivery_type as "deliveryType",
              co.semester, co.assigned_instructor_id as "assignedInstructorId",
              u.first_name || ' ' || u.last_name as "instructorName",
              co.created_at as "createdAt", co.updated_at as "updatedAt"
       FROM course_offerings co
       JOIN subjects s ON s.id = co.subject_id
       LEFT JOIN users u ON u.id = co.assigned_instructor_id
       WHERE co.id = $1`,
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException('Course offering not found');
    return result.rows[0];
  }

  async create(dto: CreateCourseOfferingDto) {
    // Validate semester required for internal
    if (dto.deliveryType === 'internal' && !dto.semester) {
      throw new BadRequestException('Semester is required for internal offerings');
    }
    if (dto.deliveryType === 'external') {
      dto.semester = null as any; // force null for external
    }

    try {
      const result = await this.pool.query(
        `INSERT INTO course_offerings
           (subject_id, program_type, language, group_number, delivery_type, semester, assigned_instructor_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, subject_id as "subjectId", program_type as "programType", language,
                   group_number as "groupNumber", delivery_type as "deliveryType",
                   semester, assigned_instructor_id as "assignedInstructorId",
                   created_at as "createdAt", updated_at as "updatedAt"`,
        [
          dto.subjectId,
          dto.programType,
          dto.language,
          dto.groupNumber,
          dto.deliveryType,
          dto.semester,
          dto.assignedInstructorId || null,
        ],
      );
      return result.rows[0];
    } catch (err: any) {
      if (err.code === '23505') {
        throw new ConflictException('A course offering with these exact 6 fields already exists');
      }
      throw err;
    }
  }

  async update(id: string, dto: UpdateCourseOfferingDto) {
    const existing = await this.pool.query(
      `SELECT * FROM course_offerings WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Course offering not found');

    // Validate semester logic
    const newDeliveryType = dto.deliveryType || existing.rows[0].delivery_type;
    const newSemester = dto.semester !== undefined ? dto.semester : existing.rows[0].semester;

    if (newDeliveryType === 'internal' && !newSemester) {
      throw new BadRequestException('Semester is required for internal offerings');
    }
    if (newDeliveryType === 'external') {
      dto.semester = null as any;
    }

    const sets: string[] = ['updated_at = NOW()'];
    const params: any[] = [];
    let idx = 1;

    if (dto.subjectId !== undefined) { sets.push(`subject_id = $${idx++}`); params.push(dto.subjectId); }
    if (dto.programType !== undefined) { sets.push(`program_type = $${idx++}`); params.push(dto.programType); }
    if (dto.language !== undefined) { sets.push(`language = $${idx++}`); params.push(dto.language); }
    if (dto.groupNumber !== undefined) { sets.push(`group_number = $${idx++}`); params.push(dto.groupNumber); }
    if (dto.deliveryType !== undefined) { sets.push(`delivery_type = $${idx++}`); params.push(dto.deliveryType); }
    if (dto.semester !== undefined) { sets.push(`semester = $${idx++}`); params.push(dto.semester); }
    if (dto.assignedInstructorId !== undefined) {
      sets.push(`assigned_instructor_id = $${idx++}`);
      params.push(dto.assignedInstructorId);
    }

    params.push(id);

    try {
      const result = await this.pool.query(
        `UPDATE course_offerings SET ${sets.join(', ')} WHERE id = $${idx}
         RETURNING id, subject_id as "subjectId", program_type as "programType", language,
                   group_number as "groupNumber", delivery_type as "deliveryType",
                   semester, assigned_instructor_id as "assignedInstructorId",
                   created_at as "createdAt", updated_at as "updatedAt"`,
        params,
      );
      return result.rows[0];
    } catch (err: any) {
      if (err.code === '23505') {
        throw new ConflictException('A course offering with these exact 6 fields already exists');
      }
      throw err;
    }
  }

  async remove(id: string) {
    const existing = await this.pool.query(
      `SELECT id FROM course_offerings WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Course offering not found');

    await this.pool.query(`DELETE FROM course_offerings WHERE id = $1`, [id]);
    return { success: true };
  }

  async assignInstructor(id: string, instructorId: string | null) {
    const existing = await this.pool.query(
      `SELECT id FROM course_offerings WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) throw new NotFoundException('Course offering not found');

    const result = await this.pool.query(
      `UPDATE course_offerings SET assigned_instructor_id = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, subject_id as "subjectId", program_type as "programType", language,
                 group_number as "groupNumber", delivery_type as "deliveryType",
                 semester, assigned_instructor_id as "assignedInstructorId",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [instructorId, id],
    );
    return result.rows[0];
  }
}
