import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { RootStackParamList } from '../App';
import { apiGetHistory, HistoryItem } from '../services/api';
import { loadCachedHistory, saveHistoryCache } from '../services/local_cache';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'History'>;
};

export default function HistoryScreen({ navigation }: Props) {
  const [detections, setDetections] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineCache, setOfflineCache] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        navigation.replace('Login');
        return;
      }

      const response = await apiGetHistory(token, 0, 50);
      setDetections(response.detections);
      setTotal(response.total);
      setOfflineCache(false);
      await saveHistoryCache(response);
    } catch (error: any) {
      const cached = await loadCachedHistory();
      if (cached.length > 0) {
        setDetections(cached);
        setTotal(cached.length);
        setOfflineCache(true);
      } else {
        Alert.alert('Historique indisponible', error.message || "Impossible de charger l'historique");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigation]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const successCount = useMemo(
    () => detections.filter((item) => item.is_authentic).length,
    [detections]
  );

  const handleLogout = async () => {
    await AsyncStorage.multiRemove(['token', 'username']);
    navigation.replace('Login');
  };

  const renderItem = ({ item }: { item: HistoryItem }) => {
    const date = item.created_at ? new Date(item.created_at).toLocaleString('fr-FR') : 'Date inconnue';

    return (
      <View style={[styles.card, item.is_authentic ? styles.cardOk : styles.cardFail]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardMain}>
            <Text style={[styles.verdict, item.is_authentic ? styles.verdictOk : styles.verdictFailText]}>
              {item.verdict}
            </Text>
            <Text style={styles.score}>{item.confidence_percent}</Text>
          </View>
          <View style={styles.badges}>
            <View style={styles.billBadge}>
              <Text style={styles.billBadgeText}>{item.bill_value ? `${item.bill_value} XAF` : 'Valeur libre'}</Text>
            </View>
            <View style={[styles.statusDot, item.is_authentic ? styles.statusDotOk : styles.statusDotFail]} />
          </View>
        </View>

        {item.rejection_reason ? <Text style={styles.rejection}>{item.rejection_reason}</Text> : null}

        <View style={styles.cardFooter}>
          <Text style={styles.footerText}>{date}</Text>
          <Text style={styles.footerText}>{item.processing_time_ms.toFixed(0)} ms</Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator color="#49dcb1" size="large" />
        <Text style={styles.loadingText}>Chargement de l historique...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Historique</Text>
          <Text style={styles.headerSubtitle}>
            {total} analyse{total > 1 ? 's' : ''} conservee{total > 1 ? 's' : ''}
          </Text>
        </View>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logoutText}>Deconnexion</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{total}</Text>
          <Text style={styles.metricLabel}>Analyses</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{successCount}</Text>
          <Text style={styles.metricLabel}>Billets coherents</Text>
        </View>
      </View>

      {offlineCache ? (
        <View style={styles.cacheBanner}>
          <Text style={styles.cacheBannerText}>
            Affichage du cache local: les interactions sont sauvegardees meme si le reseau coupe.
          </Text>
        </View>
      ) : null}

      {detections.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Aucune analyse pour le moment</Text>
          <Text style={styles.emptyText}>
            Lance un scan camera ou televerse une image depuis la galerie pour remplir l historique.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate('Scan')}>
            <Text style={styles.primaryButtonText}>Commencer un scan</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={detections}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadHistory();
              }}
              tintColor="#49dcb1"
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#07131f',
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#07131f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 14,
    color: '#9fb4c7',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  headerTitle: {
    color: '#f5fbff',
    fontSize: 30,
    fontWeight: '800',
  },
  headerSubtitle: {
    marginTop: 6,
    color: '#8ea7bb',
    fontSize: 14,
  },
  logoutText: {
    color: '#ff9d90',
    fontWeight: '700',
    marginTop: 10,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#102132',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1d3649',
  },
  metricValue: {
    color: '#f5fbff',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 6,
  },
  metricLabel: {
    color: '#8ea7bb',
    fontSize: 13,
  },
  cacheBanner: {
    backgroundColor: '#132b41',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2f5877',
    padding: 14,
    marginBottom: 14,
  },
  cacheBannerText: {
    color: '#d5e8f5',
    lineHeight: 20,
  },
  listContent: {
    gap: 12,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
  },
  cardOk: {
    backgroundColor: '#102d28',
    borderColor: '#2a6e62',
  },
  cardFail: {
    backgroundColor: '#2f1b22',
    borderColor: '#6a3544',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardMain: {
    flex: 1,
    paddingRight: 10,
  },
  verdict: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },
  verdictOk: {
    color: '#49dcb1',
  },
  verdictFailText: {
    color: '#ff8f86',
  },
  score: {
    color: '#d7eef2',
    fontSize: 14,
    fontWeight: '600',
  },
  badges: {
    alignItems: 'flex-end',
    gap: 10,
  },
  billBadge: {
    backgroundColor: 'rgba(7, 19, 31, 0.28)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  billBadgeText: {
    color: '#f5fbff',
    fontWeight: '700',
    fontSize: 12,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  statusDotOk: {
    backgroundColor: '#49dcb1',
  },
  statusDotFail: {
    backgroundColor: '#ff8f86',
  },
  rejection: {
    color: '#f7d87f',
    lineHeight: 20,
    marginTop: 12,
  },
  cardFooter: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footerText: {
    color: '#8ea7bb',
    fontSize: 12,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 60,
  },
  emptyTitle: {
    color: '#f5fbff',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
  },
  emptyText: {
    color: '#8ea7bb',
    lineHeight: 22,
    marginBottom: 24,
  },
  primaryButton: {
    backgroundColor: '#49dcb1',
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#07131f',
    fontWeight: '800',
    fontSize: 15,
  },
});
