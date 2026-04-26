import AsyncStorage from '@react-native-async-storage/async-storage';

import { StudentDetail, StudentSummary } from '../types';

const STUDENTS_KEY = 'studentcore_students_cache';
const DETAIL_PREFIX = 'studentcore_student_detail_';

export async function saveStudentsCache(items: StudentSummary[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STUDENTS_KEY, JSON.stringify(items));
  } catch {
    // Best effort offline cache.
  }
}

export async function loadStudentsCache(): Promise<StudentSummary[]> {
  try {
    const raw = await AsyncStorage.getItem(STUDENTS_KEY);
    return raw ? (JSON.parse(raw) as StudentSummary[]) : [];
  } catch {
    return [];
  }
}

export async function saveStudentDetailCache(student: StudentDetail): Promise<void> {
  try {
    await AsyncStorage.setItem(`${DETAIL_PREFIX}${student.id}`, JSON.stringify(student));
  } catch {
    // Best effort offline cache.
  }
}

export async function loadStudentDetailCache(studentId: number): Promise<StudentDetail | null> {
  try {
    const raw = await AsyncStorage.getItem(`${DETAIL_PREFIX}${studentId}`);
    return raw ? (JSON.parse(raw) as StudentDetail) : null;
  } catch {
    return null;
  }
}
