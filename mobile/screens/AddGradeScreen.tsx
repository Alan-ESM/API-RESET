import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiCreateGrade, apiGetCourses } from '../services/api';
import { useAppSession } from '../store/AppContext';
import { theme } from '../theme';
import { Course } from '../types';
import { RootStackParamList } from '../App';

type Props = NativeStackScreenProps<RootStackParamList, 'AddGrade'>;

export default function AddGradeScreen({ navigation, route }: Props) {
  const { token } = useAppSession();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [value, setValue] = useState('16');
  const [semester, setSemester] = useState('Semester 1');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!token) {
        return;
      }

      try {
        const result = await apiGetCourses(token);
        setCourses(result);
        setSelectedCourseId(result[0]?.id ?? null);
      } catch (error: any) {
        Alert.alert('Cours indisponibles', error.message || 'Impossible de charger les cours.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [token]);

  const onSubmit = async () => {
    if (!token || !selectedCourseId) {
      Alert.alert('Cours requis', 'Selectionne un cours avant de continuer.');
      return;
    }

    const numericValue = Number(value);
    if (Number.isNaN(numericValue) || numericValue < 0 || numericValue > 100) {
      Alert.alert('Note invalide', 'La note doit etre comprise entre 0 et 100.');
      return;
    }

    setSaving(true);
    try {
      await apiCreateGrade(token, {
        student_id: route.params.studentId,
        course_id: selectedCourseId,
        value: numericValue,
        semester,
      });
      Alert.alert('Note enregistree', 'La note a ete ajoutee avec succes.');
      navigation.goBack();
    } catch (error: any) {
      Alert.alert('Echec', error.message || "Impossible d'ajouter la note.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.title}>Nouvelle note</Text>
        <Text style={styles.subtitle}>{route.params.studentName}</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={theme.colors.primary} />
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Cours</Text>
            <View style={styles.wrapRow}>
              {courses.map((course) => {
                const active = selectedCourseId === course.id;
                return (
                  <Pressable
                    key={course.id}
                    style={[styles.courseButton, active && styles.courseButtonActive]}
                    onPress={() => setSelectedCourseId(course.id)}
                  >
                    <Text style={[styles.courseButtonText, active && styles.courseButtonTextActive]}>
                      {course.code}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Valeur</Text>
            <TextInput
              style={styles.input}
              value={value}
              onChangeText={setValue}
              keyboardType="numeric"
              placeholder="0 - 100"
              placeholderTextColor={theme.colors.textMuted}
            />
            <TextInput
              style={styles.input}
              value={semester}
              onChangeText={setSemester}
              placeholder="Semester 1"
              placeholderTextColor={theme.colors.textMuted}
            />
            <Pressable style={styles.primaryButton} onPress={onSubmit} disabled={saving}>
              <Text style={styles.primaryButtonText}>
                {saving ? 'Enregistrement...' : 'Ajouter la note'}
              </Text>
            </Pressable>
          </View>
        </>
      )}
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
  hero: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: {
    color: theme.colors.text,
    fontWeight: '900',
    fontSize: 26,
  },
  subtitle: {
    color: theme.colors.textMuted,
    marginTop: 8,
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
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  courseButton: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
  },
  courseButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  courseButtonText: {
    color: theme.colors.text,
    fontWeight: '800',
  },
  courseButtonTextActive: {
    color: theme.colors.surface,
  },
  input: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: theme.colors.text,
  },
  primaryButton: {
    backgroundColor: theme.colors.success,
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryButtonText: {
    color: theme.colors.surface,
    fontWeight: '800',
  },
});
