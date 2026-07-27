import { IsUUID, IsString, Matches, IsOptional, IsInt, Min, Max } from 'class-validator';

export class ProposeScheduleDto {
  @IsUUID()
  courseOfferingId: string;

  @IsUUID()
  instructorId: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  semesterStart: string; // YYYY-MM-DD

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  semesterEnd: string; // YYYY-MM-DD

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  preferredStartTime: string; // HH:MM

  @IsInt()
  @Min(1)
  @Max(4)
  hoursPerLecture: number; // 1, 2, 3, or 4

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(40)
  maxLectures?: number;
}

export class CheckConflictsDto {
  @IsUUID()
  instructorId: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime: string;

  @IsOptional()
  @IsUUID()
  excludeLectureId?: string; // exclude this lecture from conflict check (for reschedule)
}
