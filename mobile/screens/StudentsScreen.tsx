import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import StudentCard from '../components/StudentCard';
import { apiGetStudents } from '../services/api';
import { loadStudentsCache, saveStudentsCache } from '../services/local_cache';
import { useAppSession } from '../store/AppContext';
import { theme } from '../theme';
import { StudentSummary } from '../types';
import { RootStackParamList } from '../App';

type Props = NativeStackScreenProps<RootStackParamList, 'Students'>;

export default function StudentsScreen({ navigation }: Props) {
  const { token, user } = useAppSession();
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const pageSize = 8;

  const canCreate = user?.role === 'admin' || user?.role === 'teacher';

  const loadStudents = async (nextPage = page, query = search, useRefreshing = false) => {
    if (!token) {
      return;
    }

    if (useRefreshing) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await apiGetStudents(token, nextPage, pageSize, query);
      setStudents(response.data);
      setPage(response.pagination.page);
      setTotalPages(response.pagination.total_pages);
      await saveStudentsCache(response.data);
    } catch (error: any) {
      const cached = await loadStudentsCache();
      if (cached.length) {
        setStudents(cached);
        Alert.alert('Mode offline', 'Affichage du dernier cache disponible.');
      } else {
        Alert.alert('Chargement impossible', error.message || 'Erreur inconnue.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStudents(1, '');
  }, [token]);

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher un etudiant"
          placeholderTextColor={theme.colors.textMuted}
        />
        <Pressable style={styles.searchButton} onPress={() => loadStudents(1, search)}>
          <Text style={styles.searchButtonText}>Chercher</Text>
        </Pressable>
      </View>

      {canCreate ? (
        <Pressable style={styles.createButton} onPress={() => navigation.navigate('CreateStudent')}>
          <Text style={styles.createButtonText}>Ajouter un etudiant</Text>
        </Pressable>
      ) : null}

      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={students}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <StudentCard
              item={item}
              onPress={() => navigation.navigate('StudentDetail', { studentId: item.id })}
            />
          )}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadStudents(page, search, true)} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={styles.emptyText}>Aucun etudiant trouve.</Text>}
        />
      )}

      <View style={styles.pagination}>
        <Pressable
          style={[styles.pageButton, page <= 1 && styles.pageButtonDisabled]}
          onPress={() => loadStudents(page - 1, search)}
          disabled={page <= 1}
        >
          <Text style={styles.pageButtonText}>Precedent</Text>
        </Pressable>
        <Text style={styles.pageLabel}>
          Page {page} / {totalPages}
        </Text>
        <Pressable
          style={[styles.pageButton, page >= totalPages && styles.pageButtonDisabled]}
          onPress={() => loadStudents(page + 1, search)}
          disabled={page >= totalPages}
        >
          <Text style={styles.pageButtonText}>Suivant</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  toolbar: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: theme.colors.text,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 18,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: theme.colors.surface,
    fontWeight: '800',
  },
  createButton: {
    backgroundColor: theme.colors.accentSoft,
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  createButtonText: {
    color: theme.colors.accent,
    fontWeight: '800',
  },
  listContent: {
    paddingBottom: 16,
  },
  loaderBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginTop: 40,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  pageButton: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pageButtonDisabled: {
    opacity: 0.45,
  },
  pageButtonText: {
    color: theme.colors.text,
    fontWeight: '800',
  },
  pageLabel: {
    color: theme.colors.textMuted,
    fontWeight: '700',
  },
});
