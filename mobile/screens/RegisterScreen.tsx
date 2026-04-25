import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { RootStackParamList } from '../App';
import { apiRegister } from '../services/api';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Register'>;
};

function PasswordStrength({ password }: { password: string }) {
  if (!password) {
    return null;
  }

  let strength = 0;
  if (password.length >= 8) strength += 1;
  if (/[A-Z]/.test(password)) strength += 1;
  if (/[0-9]/.test(password)) strength += 1;
  if (/[^A-Za-z0-9]/.test(password)) strength += 1;

  const labels = ['Tres faible', 'Faible', 'Moyen', 'Fort'];
  const colors = ['#ff7b72', '#f4c95d', '#7ad3ff', '#49dcb1'];

  return (
    <View style={strengthStyles.container}>
      <View style={strengthStyles.bars}>
        {[0, 1, 2, 3].map((index) => (
          <View
            key={index}
            style={[
              strengthStyles.bar,
              {
                backgroundColor: index < strength ? colors[strength - 1] : '#23384b',
              },
            ]}
          />
        ))}
      </View>
      <Text style={[strengthStyles.label, { color: colors[strength - 1] || '#7c93a7' }]}>
        {strength > 0 ? labels[strength - 1] : ''}
      </Text>
    </View>
  );
}

export default function RegisterScreen({ navigation }: Props) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [createdLabel, setCreatedLabel] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;
  const successScale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 520,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const validate = (): string | null => {
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername) return "Le nom d'utilisateur est requis.";
    if (trimmedUsername.length < 3) return "Le nom d'utilisateur doit avoir au moins 3 caracteres.";
    if (!/^[a-zA-Z0-9_]+$/.test(trimmedUsername)) return "Utilise seulement lettres, chiffres et underscore.";
    if (!trimmedEmail) return "L'adresse e-mail est requise.";
    if (!/\S+@\S+\.\S+/.test(trimmedEmail)) return 'Adresse e-mail invalide.';
    if (password.length < 8) return 'Le mot de passe doit avoir au moins 8 caracteres.';
    if (password !== confirm) return 'Les mots de passe ne correspondent pas.';
    return null;
  };

  const handleRegister = async () => {
    const validationError = validate();
    if (validationError) {
      Alert.alert('Validation', validationError);
      return;
    }

    setLoading(true);
    try {
      const response = await apiRegister(username.trim(), email.trim(), password);
      await AsyncStorage.setItem('xaf_sentry_last_created_user', JSON.stringify(response.user));
      setCreatedLabel(`${response.user.username} enregistre dans la base locale`);
      setSuccess(true);

      Animated.spring(successScale, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }).start();

      setTimeout(() => navigation.goBack(), 2200);
    } catch (error: any) {
      Alert.alert('Inscription echouee', error.message || 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <View style={styles.successScreen}>
        <Animated.View style={[styles.successCard, { transform: [{ scale: successScale }] }]}>
          <Text style={styles.successTitle}>Compte cree</Text>
          <Text style={styles.successSubtitle}>{createdLabel}</Text>
          <Text style={styles.successText}>Redirection vers la connexion...</Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          <View style={styles.header}>
            <Text style={styles.headerEyebrow}>Nouvel acces</Text>
            <Text style={styles.title}>Creer un compte</Text>
            <Text style={styles.subtitle}>
              Ton compte est sauvegarde dans la base utilisee par le backend, puis disponible a la connexion.
            </Text>
          </View>

          <View style={styles.formCard}>
            <TextField
              label="Nom d'utilisateur"
              placeholder="ex: jean_dupont"
              value={username}
              onChangeText={setUsername}
              focusedField={focusedField}
              fieldId="username"
              setFocusedField={setFocusedField}
              invalid={Boolean(username) && !/^[a-zA-Z0-9_]+$/.test(username)}
              helper={
                username && !/^[a-zA-Z0-9_]+$/.test(username)
                  ? 'Seulement lettres, chiffres et underscore.'
                  : undefined
              }
              loading={loading}
            />

            <TextField
              label="Adresse e-mail"
              placeholder="jean@example.com"
              value={email}
              onChangeText={setEmail}
              focusedField={focusedField}
              fieldId="email"
              setFocusedField={setFocusedField}
              keyboardType="email-address"
              invalid={Boolean(email) && !/\S+@\S+\.\S+/.test(email)}
              helper={email && !/\S+@\S+\.\S+/.test(email) ? 'Format e-mail invalide.' : undefined}
              loading={loading}
            />

            <TextField
              label="Mot de passe"
              placeholder="Minimum 8 caracteres"
              value={password}
              onChangeText={setPassword}
              focusedField={focusedField}
              fieldId="password"
              setFocusedField={setFocusedField}
              secureTextEntry
              loading={loading}
            />
            <PasswordStrength password={password} />

            <TextField
              label="Confirmer le mot de passe"
              placeholder="Repete le mot de passe"
              value={confirm}
              onChangeText={setConfirm}
              focusedField={focusedField}
              fieldId="confirm"
              setFocusedField={setFocusedField}
              secureTextEntry
              invalid={Boolean(confirm) && confirm !== password}
              helper={confirm && confirm !== password ? 'Les mots de passe ne correspondent pas.' : undefined}
              loading={loading}
            />

            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#07131f" />
              ) : (
                <Text style={styles.primaryButtonText}>Creer mon compte</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.goBack()} disabled={loading}>
              <Text style={styles.secondaryButtonText}>Retour a la connexion</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  focusedField: string | null;
  fieldId: string;
  setFocusedField: (value: string | null) => void;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  invalid?: boolean;
  helper?: string;
  loading: boolean;
};

function TextField({
  label,
  placeholder,
  value,
  onChangeText,
  focusedField,
  fieldId,
  setFocusedField,
  secureTextEntry,
  keyboardType = 'default',
  invalid,
  helper,
  loading,
}: FieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          focusedField === fieldId && styles.inputFocused,
          invalid && styles.inputInvalid,
        ]}
        placeholder={placeholder}
        placeholderTextColor="#6f8597"
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocusedField(fieldId)}
        onBlur={() => setFocusedField(null)}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!loading}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
      />
      {helper ? <Text style={styles.helperText}>{helper}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#07131f',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 20,
  },
  headerEyebrow: {
    color: '#49dcb1',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 10,
  },
  title: {
    color: '#f5fbff',
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 10,
  },
  subtitle: {
    color: '#8ea7bb',
    lineHeight: 22,
  },
  formCard: {
    backgroundColor: '#102132',
    borderRadius: 26,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1c3447',
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    color: '#d3e2ee',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#0b1824',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#25435a',
    paddingHorizontal: 16,
    paddingVertical: 15,
    color: '#f5fbff',
    fontSize: 15,
  },
  inputFocused: {
    borderColor: '#49dcb1',
  },
  inputInvalid: {
    borderColor: '#ff7b72',
  },
  helperText: {
    color: '#ffb2aa',
    marginTop: 6,
    fontSize: 12,
  },
  primaryButton: {
    marginTop: 6,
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
  secondaryButton: {
    marginTop: 12,
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#29475f',
    backgroundColor: '#12293b',
  },
  secondaryButtonText: {
    color: '#d3e2ee',
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.55,
  },
  successScreen: {
    flex: 1,
    backgroundColor: '#07131f',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  successCard: {
    width: '100%',
    backgroundColor: '#102d28',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#49dcb1',
  },
  successTitle: {
    color: '#f5fbff',
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 10,
  },
  successSubtitle: {
    color: '#49dcb1',
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  successText: {
    color: '#c9dce8',
  },
});

const strengthStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  bar: {
    flex: 1,
    height: 6,
    borderRadius: 999,
  },
  label: {
    minWidth: 76,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '700',
  },
});
