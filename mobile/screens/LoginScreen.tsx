import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  apiHealthCheck,
  apiLogin,
  clearManualApiBaseUrl,
  getApiBaseUrl,
  getApiConnectionHints,
  hasManualApiBaseUrl,
  setManualApiBaseUrl,
} from '../services/api';
import { useAppSession } from '../store/AppContext';
import { theme } from '../theme';

export default function LoginScreen() {
  const { saveSession } = useAppSession();
  const [email, setEmail] = useState('admin@school.com');
  const [password, setPassword] = useState('admin123');
  const [serverUrl, setServerUrl] = useState('');
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savingServer, setSavingServer] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const riseAnim = useRef(new Animated.Value(28)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 550, useNativeDriver: true }),
      Animated.spring(riseAnim, { toValue: 0, useNativeDriver: true }),
    ]).start();
    initialize();
  }, []);

  const initialize = async () => {
    const url = await getApiBaseUrl();
    setServerUrl(url);
    setManualMode(await hasManualApiBaseUrl());
    await checkServer(url);
  };

  const checkServer = async (customUrl?: string) => {
    setServerOk(null);
    const ok = await apiHealthCheck(customUrl);
    setServerOk(ok);
  };

  const onLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Champs requis', 'Renseigne un email et un mot de passe.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiLogin(email.trim(), password);
      await saveSession(response.access_token, response.user);
    } catch (error: any) {
      Alert.alert('Connexion impossible', error.message || 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  };

  const saveServer = async () => {
    if (!serverUrl.trim()) {
      Alert.alert('URL requise', "Renseigne l'adresse du serveur.");
      return;
    }

    setSavingServer(true);
    try {
      const normalized = await setManualApiBaseUrl(serverUrl);
      setServerUrl(normalized);
      setManualMode(true);
      await checkServer(normalized);
    } catch (error: any) {
      Alert.alert('Adresse invalide', error.message || 'Adresse non valide.');
    } finally {
      setSavingServer(false);
    }
  };

  const useAutoMode = async () => {
    setSavingServer(true);
    try {
      await clearManualApiBaseUrl();
      setManualMode(false);
      const autoUrl = await getApiBaseUrl();
      setServerUrl(autoUrl);
      await checkServer(autoUrl);
    } finally {
      setSavingServer(false);
    }
  };

  const showServerHelp = async () => {
    const hints = await getApiConnectionHints(serverUrl);
    Alert.alert('Connexion API', hints.join('\n\n'));
  };

  const serverLabel =
    serverOk === null ? 'Verification API...' : serverOk ? 'API connectee' : 'API hors ligne';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Animated.View
          style={[
            styles.content,
            { opacity: fadeAnim, transform: [{ translateY: riseAnim }] },
          ]}
        >
          <View style={styles.hero}>
            <Text style={styles.kicker}>Gestion etudiants, notes et roles JWT</Text>
            <Text style={styles.title}>StudentCoreX</Text>
            <Text style={styles.subtitle}>
              Une app mobile Expo Go branchee sur une API FastAPI rapide et claire a demontrer.
            </Text>
          </View>

          <View style={styles.statusCard}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    serverOk === null
                      ? theme.colors.textMuted
                      : serverOk
                        ? theme.colors.success
                        : theme.colors.accent,
                },
              ]}
            />
            <Text style={styles.statusText}>{serverLabel}</Text>
            <Pressable onPress={() => checkServer(serverUrl)} style={styles.textAction}>
              <Text style={styles.textActionLabel}>Reverifier</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Connexion</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="admin@school.com"
              placeholderTextColor={theme.colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Mot de passe"
              placeholderTextColor={theme.colors.textMuted}
              secureTextEntry
            />

            <Pressable style={styles.primaryButton} onPress={onLogin} disabled={loading}>
              {loading ? (
                <ActivityIndicator color={theme.colors.surface} />
              ) : (
                <Text style={styles.primaryButtonText}>Se connecter</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.secondaryButton}
              onPress={() => setShowServerConfig((value) => !value)}
            >
              <Text style={styles.secondaryButtonText}>
                {showServerConfig ? 'Masquer la config API' : 'Configurer l adresse API'}
              </Text>
            </Pressable>

            {showServerConfig ? (
              <View style={styles.serverPanel}>
                <Text style={styles.serverLabel}>
                  Serveur actuel ({manualMode ? 'manuel' : 'auto'})
                </Text>
                <TextInput
                  style={styles.input}
                  value={serverUrl}
                  onChangeText={setServerUrl}
                  placeholder="http://192.168.1.10:8000"
                  placeholderTextColor={theme.colors.textMuted}
                  autoCapitalize="none"
                />
                <View style={styles.row}>
                  <Pressable
                    style={[styles.smallButton, styles.smallButtonPrimary]}
                    onPress={saveServer}
                    disabled={savingServer}
                  >
                    <Text style={styles.smallButtonPrimaryText}>Enregistrer</Text>
                  </Pressable>
                  <Pressable style={styles.smallButton} onPress={useAutoMode} disabled={savingServer}>
                    <Text style={styles.smallButtonText}>Mode auto</Text>
                  </Pressable>
                </View>
                <Pressable onPress={showServerHelp}>
                  <Text style={styles.helpText}>Voir les conseils de connexion</Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <View style={styles.demoCard}>
            <Text style={styles.demoTitle}>Comptes de demo</Text>
            <Text style={styles.demoText}>admin@school.com / admin123</Text>
            <Text style={styles.demoText}>teacher@school.com / teacher123</Text>
            <Text style={styles.demoText}>student@school.com / student123</Text>
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  content: {
    gap: 18,
  },
  hero: {
    gap: 10,
  },
  kicker: {
    color: theme.colors.primary,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 38,
    color: theme.colors.text,
    fontWeight: '900',
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  statusCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 10,
  },
  statusText: {
    flex: 1,
    color: theme.colors.text,
    fontWeight: '700',
  },
  textAction: {
    paddingHorizontal: 8,
  },
  textActionLabel: {
    color: theme.colors.accent,
    fontWeight: '800',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 28,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  input: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: theme.colors.text,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 18,
    alignItems: 'center',
    paddingVertical: 15,
    marginTop: 4,
  },
  primaryButtonText: {
    color: theme.colors.surface,
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  secondaryButtonText: {
    color: theme.colors.textMuted,
    fontWeight: '700',
  },
  serverPanel: {
    gap: 10,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 18,
    padding: 14,
  },
  serverLabel: {
    color: theme.colors.text,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  smallButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  smallButtonPrimary: {
    backgroundColor: theme.colors.surface,
  },
  smallButtonPrimaryText: {
    color: theme.colors.primary,
    fontWeight: '800',
  },
  smallButtonText: {
    color: theme.colors.text,
    fontWeight: '800',
  },
  helpText: {
    color: theme.colors.text,
    textDecorationLine: 'underline',
    fontWeight: '700',
  },
  demoCard: {
    backgroundColor: theme.colors.accentSoft,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  demoTitle: {
    color: theme.colors.accent,
    fontWeight: '800',
    fontSize: 16,
  },
  demoText: {
    color: theme.colors.text,
    fontWeight: '700',
  },
});
