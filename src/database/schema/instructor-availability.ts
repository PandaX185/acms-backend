import { pgTable, uuid, smallint, time, timestamp, unique } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const instructorAvailability = pgTable(
  'instructor_availability',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    instructorId: uuid('instructor_id')
      .notNull()
      .references(() => users.id),
    dayOfWeek: smallint('day_of_week').notNull(), // 0=Sunday, 6=Saturday
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique('uq_instructor_day_start').on(t.instructorId, t.dayOfWeek, t.startTime),
    // Check: start_time < end_time
  ],
);
