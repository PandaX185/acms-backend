import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { hash } from 'argon2';
import * as schema from './schema';

async function seed() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://acms:acms_secret@localhost:5432/acms',
  });
  const db = drizzle(pool, { schema });

  console.log('🌱 Seeding database...');

  // 1. Admin user — skip if exists
  const existingAdmin = await db.select().from(schema.users).where(eq(schema.users.email, 'admin@acms.com'));
  let admin: typeof existingAdmin[0];
  if (existingAdmin.length > 0) {
    admin = existingAdmin[0];
    console.log(`⏭️  Admin user already exists: ${admin.email}`);
  } else {
    const adminPassword = await hash('admin123');
    [admin] = await db
      .insert(schema.users)
      .values({
        email: 'admin@acms.com',
        passwordHash: adminPassword,
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        status: 'active',
      })
      .returning();
    console.log(`✅ Admin user: ${admin.email}`);
  }

  // 2. Instructors — skip if any exist
  const existingInstructors = await db.select().from(schema.users).where(eq(schema.users.role, 'instructor'));
  let instructors: typeof existingInstructors;
  if (existingInstructors.length > 0) {
    instructors = existingInstructors;
    console.log(`⏭️  ${instructors.length} instructors already exist`);
  } else {
    const instructorPassword = await hash('instructor123');
    instructors = await db
      .insert(schema.users)
      .values([
        {
          email: 'instructor1@acms.com',
          passwordHash: instructorPassword,
          firstName: 'Ahmed',
          lastName: 'Hassan',
          role: 'instructor',
          status: 'active',
        },
        {
          email: 'instructor2@acms.com',
          passwordHash: instructorPassword,
          firstName: 'Sara',
          lastName: 'Ali',
          role: 'instructor',
          status: 'active',
        },
        {
          email: 'instructor3@acms.com',
          passwordHash: instructorPassword,
          firstName: 'Omar',
          lastName: 'Khalil',
          role: 'instructor',
          status: 'active',
        },
      ])
      .returning();
    console.log(`✅ Created ${instructors.length} instructors`);
  }

  // 3. Subjects — skip if any exist
  const existingSubjects = await db.select().from(schema.subjects);
  let subjects: typeof existingSubjects;
  if (existingSubjects.length > 0) {
    subjects = existingSubjects;
    console.log(`⏭️  ${subjects.length} subjects already exist`);
  } else {
    const subjectNames = ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'];
    subjects = await db
      .insert(schema.subjects)
      .values(subjectNames.map((name) => ({ name })))
      .returning();
    console.log(`✅ Created ${subjects.length} subjects`);
  }

  // 4. Availability — skip if any exist
  const existingAvail = await db.select().from(schema.instructorAvailability);
  if (existingAvail.length > 0) {
    console.log(`⏭️  ${existingAvail.length} availability slots already exist`);
  } else {
    // Find instructors by email
    const inst1 = instructors.find((i) => i.email === 'instructor1@acms.com');
    const inst2 = instructors.find((i) => i.email === 'instructor2@acms.com');
    const inst3 = instructors.find((i) => i.email === 'instructor3@acms.com');

    if (inst1) {
      const avail1 = await db
        .insert(schema.instructorAvailability)
        .values([
          { instructorId: inst1.id, dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
          { instructorId: inst1.id, dayOfWeek: 3, startTime: '09:00', endTime: '12:00' },
          { instructorId: inst1.id, dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
        ])
        .returning();
      console.log(`✅ Created ${avail1.length} availability slots for instructor 1`);
    }

    if (inst2) {
      const avail2 = await db
        .insert(schema.instructorAvailability)
        .values([
          { instructorId: inst2.id, dayOfWeek: 2, startTime: '14:00', endTime: '17:00' },
          { instructorId: inst2.id, dayOfWeek: 4, startTime: '14:00', endTime: '17:00' },
        ])
        .returning();
      console.log(`✅ Created ${avail2.length} availability slots for instructor 2`);
    }

    if (inst3) {
      const avail3 = await db
        .insert(schema.instructorAvailability)
        .values([
          { instructorId: inst3.id, dayOfWeek: 1, startTime: '10:00', endTime: '15:00' },
          { instructorId: inst3.id, dayOfWeek: 2, startTime: '10:00', endTime: '15:00' },
          { instructorId: inst3.id, dayOfWeek: 3, startTime: '10:00', endTime: '15:00' },
          { instructorId: inst3.id, dayOfWeek: 4, startTime: '10:00', endTime: '15:00' },
        ])
        .returning();
      console.log(`✅ Created ${avail3.length} availability slots for instructor 3`);
    }
  }

  // 5. Course offerings — skip if any exist
  const existingOfferings = await db.select().from(schema.courseOfferings);
  if (existingOfferings.length > 0) {
    console.log(`⏭️  ${existingOfferings.length} course offerings already exist`);
  } else {
    const subject1 = subjects.find((s) => s.name === 'Skill 1');
    const subject2 = subjects.find((s) => s.name === 'Skill 2');
    const inst1 = instructors.find((i) => i.email === 'instructor1@acms.com');
    const inst2 = instructors.find((i) => i.email === 'instructor2@acms.com');

    if (subject1 && subject2 && inst1 && inst2) {
      const offerings = await db
        .insert(schema.courseOfferings)
        .values([
          {
            subjectId: subject1.id,
            programType: 'MBA',
            language: 'ar',
            groupNumber: 1,
            deliveryType: 'internal',
            semester: 'Fall 2026',
            assignedInstructorId: inst1.id,
          },
          {
            subjectId: subject2.id,
            programType: 'DBA',
            language: 'en',
            groupNumber: 1,
            deliveryType: 'external',
            semester: null,
            assignedInstructorId: inst2.id,
          },
        ])
        .returning();
      console.log(`✅ Created ${offerings.length} course offerings`);
    }
  }

  console.log('\n🎉 Seed complete!');
  console.log('   Admin: admin@acms.com / admin123');
  console.log('   Instructor 1: instructor1@acms.com / instructor123');
  console.log('   Instructor 2: instructor2@acms.com / instructor123');
  console.log('   Instructor 3: instructor3@acms.com / instructor123');

  await pool.end();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
