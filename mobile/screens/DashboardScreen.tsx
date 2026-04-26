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

import StatCard from '../components/StatCard';
import { apiGetStudents, apiHealthCheck } from '../services/api';
import { useAppSession } from '../store/AppContext';
import { theme } from '../theme';
import { RootStackParamList } from '../App';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

export default function DashboardScreen({ navigation }: Props) {
  const { logout, token, user } = useAppSession();
  const [loading, setLoading] = useState(true);
  const [studentCount, setStudentCount] = useState('0');
  const [serverStatus, setServerStatus] = useState('Verification...');

  useEffect(() => {
    const load = async () => {
      if (!token) {
        return;
      }

      setLoading(true);
      try {
        const [serverOk, students] = await Promise.all([
          apiHealthCheck(),
          apiGetStudents(token, 1, 5, ''),
        ]);
        setServerStatus(serverOk ? 'En ligne' : 'Hors ligne');
        setStudentCount(String(students.pagination.total_items));
      } catch {
        setServerStatus('Ralentissement');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [token]);

  const handleLogout = async () => {
    await logout();
  };

  const canManageStudents = user?.role === 'admin' || user?.role === 'teacher';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.greeting}>Bonjour {user?.full_name.split(' ')[0]}</Text>
        <Text style={styles.heroTitle}>Pilotage rapide du campus</Text>
        <Text style={styles.heroSubtitle}>
          Consulte les etudiants, ajoute des notes et garde un flux propre pour la demo Expo Go.
        </Text>
      </View>

      <View style={styles.statsRow}>
        <StatCard label="Role" value={user?.role || '-'} tone="primary" />
        <StatCard label="API" value={serverStatus} tone="success" />
        <StatCard label="Etudiants" value={studentCount} tone="accent" />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Actions rapides</Text>
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <>
            <Pressable style={styles.primaryAction} onPress={() => navigation.navigate('Students')}>
              <Text style={styles.primaryActionText}>Ouvrir la liste des etudiants</Text>
            </Pressable>
            {canManageStudents ? (
              <Pressable
                style={styles.secondaryAction}
                onPress={() => navigation.navigate('CreateStudent')}
              >
                <Text style={styles.secondaryActionText}>Creer un nouvel etudiant</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Compte connecte</Text>
        <Text style={styles.detailLine}>{user?.email}</Text>
        <Text style={styles.detailLine}>JWT mobile actif et adresse API dynamique.</Text>
        <Pressable
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Text style={styles.logoutButtonText}>Se deconnecter</Text>
        </Pressable>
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
    padding: 20,
    gap: 18,
  },
  hero: {
    backgroundColor: theme.colors.surface,
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  greeting: {
    color: theme.colors.primary,
    fontWeight: '800',
    marginBottom: 8,
  },
  heroTitle: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: '900',
    marginBottom: 8,
  },
  heroSubtitle: {
    color: theme.colors.textMuted,
    lineHeight: 22,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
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
  primaryAction: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 16,
    borderRadius: 18,
    alignItems: 'center',
  },
  primaryActionText: {
    color: theme.colors.surface,
    fontWeight: '800',
  },
  secondaryAction: {
    backgroundColor: theme.colors.accentSoft,
    paddingVertical: 16,
    borderRadius: 18,
    alignItems: 'center',
  },
  secondaryActionText: {
    color: theme.colors.accent,
    fontWeight: '800',
  },
  detailLine: {
    color: theme.colors.textMuted,
    lineHeight: 22,
  },
  logoutButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffe2e2',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 8,
  },
  logoutButtonText: {
    color: theme.colors.danger,
    fontWeight: '800',
  },
});
