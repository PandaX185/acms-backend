import { pgTable, uuid, varchar, date, time, text, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users';
import { lectures } from './lectures';

export const rescheduleRequests = pgTable('reschedule_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  lectureId: uuid('lecture_id')
    .notNull()
    .references(() => lectures.id),
  requestedBy: uuid('requested_by')
    .notNull()
    .references(() => users.id),
  reason: text('reason').notNull(),
  originalDate: date('original_date').notNull(),
  originalStart: time('original_start').notNull(),
  originalEnd: time('original_end').notNull(),
  proposedDate: date('proposed_date'),
  proposedStart: time('proposed_start'),
  proposedEnd: time('proposed_end'),
  alternativeSlots: jsonb('alternative_slots'), // JSON array of suggested slots
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  // 'pending' | 'approved' | 'rejected'
  adminNotes: text('admin_notes'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
