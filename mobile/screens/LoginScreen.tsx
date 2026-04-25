import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { RootStackParamList } from '../App';
import {
  apiHealthCheck,
  apiLogin,
  clearManualApiBaseUrl,
  getApiBaseUrl,
  getApiConnectionHints,
  hasManualApiBaseUrl,
  setManualApiBaseUrl,
} from '../services/api';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Login'>;
};

export default function LoginScreen({ navigation }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState('');
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [savingServerUrl, setSavingServerUrl] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [lastCreatedUser, setLastCreatedUser] = useState<string | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const shieldScale = useRef(new Animated.Value(0.7)).current;
  const shieldPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 7,
        tension: 50,
        useNativeDriver: true,
      }),
      Animated.spring(shieldScale, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(shieldPulse, {
          toValue: 1.08,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(shieldPulse, {
          toValue: 1.0,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    );

    pulse.start();
    initializeServerState();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        initializeServerState();
      }
    });

    return () => {
      pulse.stop();
      subscription.remove();
    };
  }, []);

  const initializeServerState = async () => {
    const currentApiUrl = await getApiBaseUrl();
    try {
      const raw = await AsyncStorage.getItem('xaf_sentry_last_created_user');
      const parsed = raw ? JSON.parse(raw) : null;
      setLastCreatedUser(parsed?.username || null);
    } catch {
      setLastCreatedUser(null);
    }
    setServerUrl(currentApiUrl);
    setManualMode(await hasManualApiBaseUrl());
    await checkServer(currentApiUrl);
  };

  const checkServer = async (customUrl?: string) => {
    setServerOk(null);
    const ok = await apiHealthCheck(customUrl);
    setServerOk(ok);
  };

  const showServerHelp = async () => {
    const hints = await getApiConnectionHints();
    Alert.alert('Connexion serveur', hints.join('\n\n'));
  };

  const handleSaveServerUrl = async () => {
    if (!serverUrl.trim()) {
      Alert.alert('Adresse requise', 'Entre une adresse serveur ou repasse en mode auto.');
      return;
    }

    setSavingServerUrl(true);
    try {
      const normalized = await setManualApiBaseUrl(serverUrl);
      setServerUrl(normalized);
      setManualMode(true);
      await checkServer(normalized);
      Alert.alert('Serveur mis a jour', `Nouvelle URL utilisee :\n${normalized}`);
    } catch (error: any) {
      Alert.alert('Adresse invalide', error.message || 'Impossible d enregistrer cette adresse.');
    } finally {
      setSavingServerUrl(false);
    }
  };

  const handleAutoMode = async () => {
    setSavingServerUrl(true);
    try {
      await clearManualApiBaseUrl();
      setManualMode(false);
      const detectedUrl = await getApiBaseUrl();
      setServerUrl(detectedUrl);
      await checkServer(detectedUrl);
    } finally {
      setSavingServerUrl(false);
    }
  };

  const handleLogin = async () => {
    if (!username.trim()) {
      Alert.alert('Champ manquant', "Veuillez entrer votre nom d'utilisateur.");
      return;
    }

    if (!password.trim()) {
      Alert.alert('Champ manquant', 'Veuillez entrer votre mot de passe.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiLogin(username.trim(), password);
      await AsyncStorage.setItem('token', response.access_token);
      await AsyncStorage.setItem('username', response.user.username);
      navigation.replace('Scan');
    } catch (error: any) {
      Alert.alert('Connexion echouee', error.message || 'Erreur inconnue', [{ text: 'OK' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.serverBadge}>
        <View
          style={[
            styles.serverDot,
            {
              backgroundColor:
                serverOk === null ? '#888' : serverOk ? '#00cc66' : '#ff4444',
            },
          ]}
        />
        <Text style={styles.serverText}>
          {serverOk === null
            ? 'Verification...'
            : serverOk
              ? 'Serveur connecte'
              : 'Serveur hors ligne'}
        </Text>
        <TouchableOpacity onPress={() => checkServer(serverUrl)} style={styles.retryBtn}>
          <Text style={styles.retryText}>↻</Text>
        </TouchableOpacity>
      </View>

      <Animated.View
        style={[
          styles.content,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        <View style={styles.header}>
          <Animated.Text
            style={[
              styles.logo,
              { transform: [{ scale: Animated.multiply(shieldScale, shieldPulse) }] },
            ]}
          >
            🛡️
          </Animated.Text>
          <Text style={styles.title}>XAF-Sentry</Text>
          <Text style={styles.subtitle}>Detection de faux billets - Cameroun</Text>
        </View>

        <View style={styles.form}>
          {lastCreatedUser && (
            <View style={styles.infoBox}>
              <Text style={styles.infoTitle}>Dernier compte cree</Text>
              <Text style={styles.infoText}>
                `{lastCreatedUser}` a ete sauvegarde dans la base active du backend.
              </Text>
            </View>
          )}

          <TextInput
            style={[styles.input, focusedField === 'user' && styles.inputFocused]}
            placeholder="Nom d'utilisateur"
            placeholderTextColor="#555"
            value={username}
            onChangeText={setUsername}
            onFocus={() => setFocusedField('user')}
            onBlur={() => setFocusedField(null)}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
          />

          <TextInput
            style={[styles.input, focusedField === 'pass' && styles.inputFocused]}
            placeholder="Mot de passe"
            placeholderTextColor="#555"
            value={password}
            onChangeText={setPassword}
            onFocus={() => setFocusedField('pass')}
            onBlur={() => setFocusedField(null)}
            secureTextEntry
            editable={!loading}
          />

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#0f0f23" />
            ) : (
              <Text style={styles.buttonText}>Se connecter</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serverConfigToggle}
            onPress={() => setShowServerConfig((value) => !value)}
          >
            <Text style={styles.serverConfigToggleText}>
              {showServerConfig ? 'Masquer la config serveur' : 'Configurer le serveur'}
            </Text>
          </TouchableOpacity>

          {showServerConfig && (
            <View style={styles.serverConfigBox}>
              <Text style={styles.serverConfigLabel}>
                URL serveur actuelle ({manualMode ? 'mode manuel' : 'mode auto'})
              </Text>
              <TextInput
                style={[styles.input, styles.serverInput]}
                placeholder="http://adresse-du-pc:8000/api/v1"
                placeholderTextColor="#555"
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!savingServerUrl}
              />
              <View style={styles.serverConfigActions}>
                <TouchableOpacity
                  style={[styles.serverActionBtn, savingServerUrl && styles.buttonDisabled]}
                  onPress={handleSaveServerUrl}
                  disabled={savingServerUrl}
                >
                  <Text style={styles.serverActionBtnText}>Enregistrer</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.serverActionBtnSecondary, savingServerUrl && styles.buttonDisabled]}
                  onPress={handleAutoMode}
                  disabled={savingServerUrl}
                >
                  <Text style={styles.serverActionBtnSecondaryText}>Mode auto</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {serverOk === false && (
            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>Connexion serveur indisponible</Text>
              <Text style={styles.warningText}>
                URL actuelle :{'\n'}
                <Text style={styles.warningCode}>{serverUrl}</Text>{'\n\n'}
                Si tu as change de reseau, ouvre "Configurer le serveur" puis :
                {'\n'}- passe en mode auto
                {'\n'}- ou entre la nouvelle adresse IP du PC
              </Text>
              <TouchableOpacity style={styles.helpButton} onPress={showServerHelp}>
                <Text style={styles.helpButtonText}>Voir l'aide de connexion</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            style={styles.registerLinkButton}
            onPress={() => navigation.navigate('Register')}
            disabled={loading}
          >
            <Text style={styles.registerLinkText}>
              Nouveau ici ? <Text style={styles.registerLinkHighlight}>Creer un compte</Text>
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.version}>v1.0.0 - XAF-Sentry</Text>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f23', paddingHorizontal: 32 },
  content: { flex: 1, justifyContent: 'center' },
  serverBadge: {
    position: 'absolute',
    top: 50,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#333',
    zIndex: 10,
  },
  serverDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  serverText: { color: '#aaa', fontSize: 11 },
  retryBtn: { marginLeft: 8 },
  retryText: { color: '#00d4ff', fontSize: 16, fontWeight: 'bold' },
  header: { alignItems: 'center', marginBottom: 48 },
  logo: { fontSize: 72, marginBottom: 16 },
  title: { fontSize: 32, fontWeight: 'bold', color: '#00d4ff', letterSpacing: 2 },
  subtitle: { fontSize: 13, color: '#666', marginTop: 6, textAlign: 'center' },
  form: { gap: 14 },
  input: {
    backgroundColor: '#1a1a2e',
    color: '#fff',
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#2a2a4a',
  },
  inputFocused: { borderColor: '#00d4ff', borderWidth: 1.5 },
  button: {
    backgroundColor: '#00d4ff',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 6,
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: '#0f0f23', fontWeight: 'bold', fontSize: 16 },
  serverConfigToggle: {
    alignItems: 'center',
    marginTop: 8,
  },
  serverConfigToggleText: {
    color: '#7fbfff',
    fontSize: 13,
    fontWeight: '600',
  },
  serverConfigBox: {
    backgroundColor: '#161d35',
    borderWidth: 1,
    borderColor: '#2f3a62',
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  serverConfigLabel: {
    color: '#c5d7ff',
    fontSize: 12,
    fontWeight: '600',
  },
  serverInput: {
    marginTop: 2,
  },
  serverConfigActions: {
    flexDirection: 'row',
    gap: 10,
  },
  serverActionBtn: {
    flex: 1,
    backgroundColor: '#00d4ff',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  serverActionBtnText: {
    color: '#0f0f23',
    fontWeight: '700',
  },
  serverActionBtnSecondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#00d4ff',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  serverActionBtnSecondaryText: {
    color: '#00d4ff',
    fontWeight: '700',
  },
  warningBox: {
    backgroundColor: '#2a1a0a',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ff8800',
    marginTop: 4,
  },
  warningTitle: {
    color: '#ffcc66',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  warningText: { color: '#ffa500', fontSize: 12, lineHeight: 20 },
  warningCode: {
    color: '#00d4ff',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  infoBox: {
    backgroundColor: '#102d28',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1f7867',
  },
  infoTitle: {
    color: '#a9ffe5',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  infoText: {
    color: '#dbfff5',
    fontSize: 12,
    lineHeight: 19,
  },
  helpButton: {
    marginTop: 10,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#00d4ff',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  helpButtonText: { color: '#00d4ff', fontSize: 12, fontWeight: '600' },
  registerLinkButton: { marginTop: 16, alignItems: 'center' },
  registerLinkText: { color: '#666', fontSize: 14 },
  registerLinkHighlight: { color: '#00d4ff', fontWeight: 'bold' },
  version: { color: '#333', fontSize: 11, textAlign: 'center', marginTop: 40 },
});
