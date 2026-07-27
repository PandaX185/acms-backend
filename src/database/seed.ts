import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { hash } from 'argon2';
import * as schema from './schema';

async function seed() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://acms:acms_secret@localhost:5432/acms',
  });
  const db = drizzle(pool, { schema });

  console.log('🌱 Seeding database...');

  // 1. Create admin user
  const adminPassword = await hash('admin123');
  const [admin] = await db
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

  // 2. Create sample instructors
  const instructorPassword = await hash('instructor123');
  const instructors = await db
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

  // 3. Create initial subjects
  const subjectNames = ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'];
  const subjects = await db
    .insert(schema.subjects)
    .values(subjectNames.map((name) => ({ name })))
    .returning();
  console.log(`✅ Created ${subjects.length} subjects`);

  // 4. Create availability for instructors
  // Instructor 1: Mon(1)/Wed(3)/Fri(5) 9:00-12:00
  const avail1 = await db
    .insert(schema.instructorAvailability)
    .values([
      { instructorId: instructors[0].id, dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
      { instructorId: instructors[0].id, dayOfWeek: 3, startTime: '09:00', endTime: '12:00' },
      { instructorId: instructors[0].id, dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
    ])
    .returning();
  console.log(`✅ Created ${avail1.length} availability slots for instructor 1`);

  // Instructor 2: Tue(2)/Thu(4) 14:00-17:00
  const avail2 = await db
    .insert(schema.instructorAvailability)
    .values([
      { instructorId: instructors[1].id, dayOfWeek: 2, startTime: '14:00', endTime: '17:00' },
      { instructorId: instructors[1].id, dayOfWeek: 4, startTime: '14:00', endTime: '17:00' },
    ])
    .returning();
  console.log(`✅ Created ${avail2.length} availability slots for instructor 2`);

  // Instructor 3: Mon-Thu 10:00-15:00
  const avail3 = await db
    .insert(schema.instructorAvailability)
    .values([
      { instructorId: instructors[2].id, dayOfWeek: 1, startTime: '10:00', endTime: '15:00' },
      { instructorId: instructors[2].id, dayOfWeek: 2, startTime: '10:00', endTime: '15:00' },
      { instructorId: instructors[2].id, dayOfWeek: 3, startTime: '10:00', endTime: '15:00' },
      { instructorId: instructors[2].id, dayOfWeek: 4, startTime: '10:00', endTime: '15:00' },
    ])
    .returning();
  console.log(`✅ Created ${avail3.length} availability slots for instructor 3`);

  // 5. Create sample course offerings
  const offerings = await db
    .insert(schema.courseOfferings)
    .values([
      {
        subjectId: subjects[0].id,
        programType: 'MBA',
        language: 'ar',
        groupNumber: 1,
        deliveryType: 'internal',
        semester: 'Fall 2026',
        assignedInstructorId: instructors[0].id,
      },
      {
        subjectId: subjects[1].id,
        programType: 'DBA',
        language: 'en',
        groupNumber: 1,
        deliveryType: 'external',
        semester: null,
        assignedInstructorId: instructors[1].id,
      },
    ])
    .returning();
  console.log(`✅ Created ${offerings.length} course offerings`);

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
