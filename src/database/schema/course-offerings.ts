import { pgTable, uuid, varchar, smallint, timestamp, unique } from 'drizzle-orm/pg-core';
import { users } from './users';
import { subjects } from './subjects';

export const courseOfferings = pgTable(
  'course_offerings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    subjectId: uuid('subject_id')
      .notNull()
      .references(() => subjects.id),
    programType: varchar('program_type', { length: 10 }).notNull(), // 'MBA' | 'DBA'
    language: varchar('language', { length: 2 }).notNull(), // 'ar' | 'en'
    groupNumber: smallint('group_number').notNull(), // 1-9
    deliveryType: varchar('delivery_type', { length: 10 }).notNull(), // 'internal' | 'external'
    semester: varchar('semester', { length: 20 }), // required if internal, null if external
    assignedInstructorId: uuid('assigned_instructor_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique('uq_offering').on(
      t.subjectId,
      t.programType,
      t.language,
      t.groupNumber,
      t.deliveryType,
      t.semester,
    ),
  ],
);
