import { IsUUID, IsIn, IsInt, Min, Max, IsOptional, IsString, Matches } from 'class-validator';

export class CreateCourseOfferingDto {
  @IsUUID()
  subjectId: string;

  @IsIn(['MBA', 'DBA'])
  programType: 'MBA' | 'DBA';

  @IsIn(['ar', 'en'])
  language: 'ar' | 'en';

  @IsInt()
  @Min(1)
  @Max(9)
  groupNumber: number;

  @IsIn(['internal', 'external'])
  deliveryType: 'internal' | 'external';

  @IsOptional()
  @IsString()
  @Matches(/^(FALL|SPRING)$/)
  semester?: string; // required if internal

  @IsOptional()
  @IsUUID()
  assignedInstructorId?: string;
}

export class UpdateCourseOfferingDto {
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @IsOptional()
  @IsIn(['MBA', 'DBA'])
  programType?: 'MBA' | 'DBA';

  @IsOptional()
  @IsIn(['ar', 'en'])
  language?: 'ar' | 'en';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9)
  groupNumber?: number;

  @IsOptional()
  @IsIn(['internal', 'external'])
  deliveryType?: 'internal' | 'external';

  @IsOptional()
  @IsString()
  @Matches(/^(FALL|SPRING)$/)
  semester?: string;

  @IsOptional()
  @IsUUID()
  assignedInstructorId?: string | null;
}
