export type UserRole = 'admin' | 'teacher' | 'student';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export interface Course {
  id: number;
  code: string;
  name: string;
  credits: number;
}

export interface Grade {
  id: number;
  student_id: number;
  course_id: number;
  value: number;
  semester: string;
  created_at: string;
}

export interface StudentSummary {
  id: number;
  student_code: string;
  first_name: string;
  last_name: string;
  email: string;
  level: string;
  status: string;
  created_at: string;
}

export interface StudentDetail extends StudentSummary {
  phone?: string | null;
  address?: string | null;
  courses: Course[];
  grades: Grade[];
  average_grade?: number | null;
}

export interface StudentListResponse {
  data: StudentSummary[];
  pagination: PaginationMeta;
}

export interface CreateStudentPayload {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  level: string;
  address?: string;
  course_ids: number[];
}

export interface CreateGradePayload {
  student_id: number;
  course_id: number;
  value: number;
  semester: string;
}
