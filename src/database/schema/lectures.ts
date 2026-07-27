import { pgTable, uuid, varchar, smallint, date, time, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users';
import { courseOfferings } from './course-offerings';

export const lectures = pgTable('lectures', {
  id: uuid('id').primaryKey().defaultRandom(),
  courseOfferingId: uuid('course_offering_id')
    .notNull()
    .references(() => courseOfferings.id),
  instructorId: uuid('instructor_id')
    .notNull()
    .references(() => users.id),
  lectureNumber: smallint('lecture_number').notNull(),
  scheduledDate: date('scheduled_date').notNull(),
  startTime: time('start_time').notNull(),
  endTime: time('end_time').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('scheduled'),
  // 'scheduled' | 'completed' | 'cancelled' | 'rescheduled'
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
