import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiGetStudent } from '../services/api';
import { loadStudentDetailCache, saveStudentDetailCache } from '../services/local_cache';
import { useAppSession } from '../store/AppContext';
import { theme } from '../theme';
import { StudentDetail } from '../types';
import { RootStackParamList } from '../App';

type Props = NativeStackScreenProps<RootStackParamList, 'StudentDetail'>;

export default function StudentDetailScreen({ navigation, route }: Props) {
  const { token, user } = useAppSession();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const canAddGrade = user?.role === 'admin' || user?.role === 'teacher';

  useEffect(() => {
    const load = async () => {
      if (!token) {
        return;
      }

      setLoading(true);
      try {
        const response = await apiGetStudent(token, route.params.studentId);
        setStudent(response);
        await saveStudentDetailCache(response);
      } catch (error: any) {
        const cached = await loadStudentDetailCache(route.params.studentId);
        if (cached) {
          setStudent(cached);
          Alert.alert('Mode offline', 'Affichage de la derniere fiche en cache.');
        } else {
          Alert.alert('Chargement impossible', error.message || 'Erreur inconnue.');
        }
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [route.params.studentId, token]);

  if (loading) {
    return (
      <View style={styles.loaderBox}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  if (!student) {
    return (
      <View style={styles.loaderBox}>
        <Text style={styles.emptyText}>Fiche etudiant indisponible.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.levelBadge}>
          <Text style={styles.levelBadgeText}>{student.level}</Text>
        </View>
        <Text style={styles.name}>
          {student.first_name} {student.last_name}
        </Text>
        <Text style={styles.meta}>{student.student_code}</Text>
        <Text style={styles.meta}>{student.email}</Text>
        {student.phone ? <Text style={styles.meta}>{student.phone}</Text> : null}
        {student.address ? <Text style={styles.meta}>{student.address}</Text> : null}
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Moyenne</Text>
          <Text style={styles.statValue}>
            {student.average_grade !== null && student.average_grade !== undefined
              ? `${student.average_grade}/100`
              : 'N/A'}
          </Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Cours</Text>
          <Text style={styles.statValue}>{student.courses.length}</Text>
        </View>
      </View>

      {canAddGrade ? (
        <Pressable
          style={styles.primaryButton}
          onPress={() =>
            navigation.navigate('AddGrade', {
              studentId: student.id,
              studentName: `${student.first_name} ${student.last_name}`,
            })
          }
        >
          <Text style={styles.primaryButtonText}>Ajouter une note</Text>
        </Pressable>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Cours suivis</Text>
        {student.courses.length ? (
          student.courses.map((course) => (
            <View key={course.id} style={styles.courseChip}>
              <Text style={styles.courseChipTitle}>{course.code}</Text>
              <Text style={styles.courseChipText}>
                {course.name} - {course.credits} credits
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>Aucun cours relie.</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Dernieres notes</Text>
        {student.grades.length ? (
          student.grades.map((grade) => (
            <View key={grade.id} style={styles.gradeRow}>
              <Text style={styles.gradeValue}>{grade.value}/100</Text>
              <View style={styles.gradeMetaBox}>
                <Text style={styles.gradeMeta}>Cours #{grade.course_id}</Text>
                <Text style={styles.gradeMeta}>{grade.semester}</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>Aucune note enregistree.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    padding: 18,
    gap: 16,
  },
  loaderBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
  },
  emptyText: {
    color: theme.colors.textMuted,
  },
  hero: {
    backgroundColor: theme.colors.surface,
    borderRadius: 26,
    padding: 22,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  levelBadge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.successSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  levelBadgeText: {
    color: theme.colors.success,
    fontWeight: '800',
  },
  name: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: '900',
  },
  meta: {
    color: theme.colors.textMuted,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontWeight: '700',
    marginBottom: 8,
  },
  statValue: {
    color: theme.colors.primary,
    fontWeight: '900',
    fontSize: 24,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: theme.colors.surface,
    fontWeight: '800',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontWeight: '800',
    fontSize: 17,
  },
  courseChip: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 18,
    padding: 14,
  },
  courseChipTitle: {
    color: theme.colors.primary,
    fontWeight: '800',
    marginBottom: 4,
  },
  courseChipText: {
    color: theme.colors.text,
  },
  gradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.accentSoft,
    borderRadius: 18,
    padding: 14,
  },
  gradeValue: {
    color: theme.colors.accent,
    fontSize: 22,
    fontWeight: '900',
  },
  gradeMetaBox: {
    alignItems: 'flex-end',
  },
  gradeMeta: {
    color: theme.colors.text,
    fontWeight: '700',
  },
});
