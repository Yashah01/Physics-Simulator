export type UserRole = 'GUEST' | 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string | null;
  name: string;
  titlePrefix?: string | null;
  role: UserRole;
  authProvider: 'guest' | 'local' | 'google' | 'github' | 'facebook' | 'passkey';
  linkedProviders: string[];
  institution?: string | null;
  academicLevel?: string | null;
  department?: string | null;
  teachingLevel?: string | null;
  joinedClassCodes?: string[];
  createdClassCodes?: string[];
  avatarUrl?: string | null;
  createdAt: string;
}

export interface ClassroomSummary {
  id: string;
  name: string;
  joinCode: string;
  teacherId: string;
  teacherName: string;
  memberCount: number;
  assignedExperimentIds: string[];
  createdAt: string;
}

export interface ClassroomStudentProgress {
  studentId: string;
  studentName: string;
  studentEmail: string | null;
  runsCount: number;
  lastActiveAt: string | null;
  recentExperimentTitle: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
