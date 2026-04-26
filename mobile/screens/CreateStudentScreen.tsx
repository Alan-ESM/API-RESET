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

import { apiCreateStudent, apiGetCourses } from '../services/api';
import { useAppSession } from '../store/AppContext';
import { theme } from '../theme';
import { Course } from '../types';
import { RootStackParamList } from '../App';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateStudent'>;

export default function CreateStudentScreen({ navigation }: Props) {
  const { token } = useAppSession();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<number[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [level, setLevel] = useState('L1');
  const [address, setAddress] = useState('');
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
      } catch (error: any) {
        Alert.alert('Cours indisponibles', error.message || 'Impossible de charger les cours.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [token]);

  const toggleCourse = (courseId: number) => {
    setSelectedCourses((current) =>
      current.includes(courseId)
        ? current.filter((item) => item !== courseId)
        : [...current, courseId]
    );
  };

  const onSubmit = async () => {
    if (!token) {
      return;
    }
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      Alert.alert('Champs requis', 'Nom, prenom et email sont obligatoires.');
      return;
    }

    setSaving(true);
    try {
      const student = await apiCreateStudent(token, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        level: level.trim() || 'L1',
        address: address.trim() || undefined,
        course_ids: selectedCourses,
      });
      Alert.alert('Etudiant cree', `${student.first_name} ${student.last_name} a ete ajoute.`);
      navigation.replace('StudentDetail', { studentId: student.id });
    } catch (error: any) {
      Alert.alert('Creation impossible', error.message || 'Erreur inconnue.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Identite</Text>
        <TextInput
          style={styles.input}
          value={firstName}
          onChangeText={setFirstName}
          placeholder="Prenom"
          placeholderTextColor={theme.colors.textMuted}
        />
        <TextInput
          style={styles.input}
          value={lastName}
          onChangeText={setLastName}
          placeholder="Nom"
          placeholderTextColor={theme.colors.textMuted}
        />
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="email@school.com"
          placeholderTextColor={theme.colors.textMuted}
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="Telephone"
          placeholderTextColor={theme.colors.textMuted}
        />
        <TextInput
          style={styles.input}
          value={level}
          onChangeText={setLevel}
          placeholder="L1"
          placeholderTextColor={theme.colors.textMuted}
        />
        <TextInput
          style={[styles.input, styles.multilineInput]}
          value={address}
          onChangeText={setAddress}
          placeholder="Adresse"
          placeholderTextColor={theme.colors.textMuted}
          multiline
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Cours</Text>
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <View style={styles.wrapRow}>
            {courses.map((course) => {
              const active = selectedCourses.includes(course.id);
              return (
                <Pressable
                  key={course.id}
                  style={[styles.courseButton, active && styles.courseButtonActive]}
                  onPress={() => toggleCourse(course.id)}
                >
                  <Text style={[styles.courseButtonText, active && styles.courseButtonTextActive]}>
                    {course.code}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <Pressable style={styles.primaryButton} onPress={onSubmit} disabled={saving}>
        <Text style={styles.primaryButtonText}>
          {saving ? 'Creation en cours...' : "Creer l'etudiant"}
        </Text>
      </Pressable>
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
  input: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: theme.colors.text,
  },
  multilineInput: {
    minHeight: 88,
    textAlignVertical: 'top',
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
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  courseButtonText: {
    color: theme.colors.text,
    fontWeight: '800',
  },
  courseButtonTextActive: {
    color: theme.colors.surface,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 18,
    alignItems: 'center',
    paddingVertical: 16,
    marginBottom: 20,
  },
  primaryButtonText: {
    color: theme.colors.surface,
    fontWeight: '800',
  },
});
