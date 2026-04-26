import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme';

type Props = {
  label: string;
  value: string;
  tone?: 'primary' | 'success' | 'accent';
};

export default function StatCard({ label, value, tone = 'primary' }: Props) {
  const toneColors = {
    primary: { bg: theme.colors.primarySoft, text: theme.colors.primary },
    success: { bg: theme.colors.successSoft, text: theme.colors.success },
    accent: { bg: theme.colors.accentSoft, text: theme.colors.accent },
  }[tone];

  return (
    <View style={[styles.card, { backgroundColor: toneColors.bg }]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, { color: toneColors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 100,
    borderRadius: 22,
    padding: 16,
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginBottom: 8,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  value: {
    fontSize: 24,
    fontWeight: '800',
  },
});
