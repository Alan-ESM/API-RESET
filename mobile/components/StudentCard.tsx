import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme';
import { StudentSummary } from '../types';

type Props = {
  item: StudentSummary;
  onPress: () => void;
};

export default function StudentCard({ item, onPress }: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{item.level}</Text>
      </View>
      <Text style={styles.name}>
        {item.first_name} {item.last_name}
      </Text>
      <Text style={styles.email}>{item.email}</Text>
      <View style={styles.footer}>
        <Text style={styles.code}>{item.student_code}</Text>
        <Text style={styles.status}>{item.status}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: theme.colors.shadow,
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  badgeText: {
    color: theme.colors.primary,
    fontWeight: '800',
    fontSize: 11,
  },
  name: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  email: {
    color: theme.colors.textMuted,
    marginTop: 6,
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  code: {
    color: theme.colors.text,
    fontWeight: '700',
  },
  status: {
    color: theme.colors.success,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
});
