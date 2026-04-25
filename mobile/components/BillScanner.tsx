// mobile/components/BillScanner.tsx

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';

interface Props {
  onCapture: () => void;
  scanning:  boolean;
}

export default function BillScanner({ onCapture, scanning }: Props) {
  return (
    <View style={styles.container}>
      {/* Cadre de visée */}
      <View style={styles.frame}>
        <View style={styles.corner} />
      </View>

      <Text style={styles.hint}>
        Placez le billet dans le cadre{'\n'}
        Flash activé — détection du filigrane
      </Text>

      <TouchableOpacity
        style={[styles.button, scanning && styles.buttonDisabled]}
        onPress={onCapture}
        disabled={scanning}
      >
        {scanning
          ? <ActivityIndicator color="#0f0f23" />
          : <Text style={styles.buttonText}>📸 Analyser</Text>
        }
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', padding: 16 },
  frame: {
    width: 280, height: 170,
    borderWidth: 2, borderColor: '#00d4ff',
    borderRadius: 8, marginBottom: 16,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: 'rgba(0,212,255,0.05)',
  },
  corner:     { width: 40, height: 40, borderWidth: 3, borderColor: '#00d4ff', borderRadius: 4 },
  hint:       { color: '#aaa', textAlign: 'center', fontSize: 13, marginBottom: 20, lineHeight: 20 },
  button: {
    backgroundColor: '#00d4ff', borderRadius: 12,
    paddingHorizontal: 32, paddingVertical: 14,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText:     { color: '#0f0f23', fontWeight: 'bold', fontSize: 16 },
});