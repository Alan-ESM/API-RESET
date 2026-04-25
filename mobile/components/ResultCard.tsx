// mobile/components/ResultCard.tsx

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DetectionResponse } from '../services/api';

interface Props {
  result: DetectionResponse;
}

export default function ResultCard({ result }: Props) {
  const isAuth = result.is_authentic;

  return (
    <View style={[styles.card, isAuth ? styles.cardOk : styles.cardFail]}>
      <Text style={styles.icon}>{isAuth ? '✅' : '❌'}</Text>
      <Text style={[styles.verdict, { color: isAuth ? '#00cc66' : '#ff4444' }]}>
        {result.verdict}
      </Text>
      <Text style={styles.score}>{result.confidence_percent}</Text>

      {result.rejection_reason && (
        <Text style={styles.rejection}>{result.rejection_reason}</Text>
      )}

      <Text style={styles.time}>
        Traité en {result.processing_time_ms.toFixed(1)} ms
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16, padding: 24, alignItems: 'center',
    borderWidth: 2, marginVertical: 8,
  },
  cardOk:    { backgroundColor: '#0a2a1a', borderColor: '#00cc66' },
  cardFail:  { backgroundColor: '#2a0a0a', borderColor: '#ff4444' },
  icon:      { fontSize: 48, marginBottom: 8 },
  verdict:   { fontSize: 22, fontWeight: 'bold' },
  score:     { fontSize: 15, color: '#aaa', marginTop: 4 },
  rejection: { color: '#ffa500', fontSize: 13, marginTop: 12, textAlign: 'center' },
  time:      { color: '#555', fontSize: 11, marginTop: 12 },
});