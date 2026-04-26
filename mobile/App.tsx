import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';

import DashboardScreen from './screens/DashboardScreen';
import AddGradeScreen from './screens/AddGradeScreen';
import CreateStudentScreen from './screens/CreateStudentScreen';
import LoginScreen from './screens/LoginScreen';
import StudentDetailScreen from './screens/StudentDetailScreen';
import StudentsScreen from './screens/StudentsScreen';
import { AppProvider, useAppSession } from './store/AppContext';
import { theme } from './theme';

export type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  Students: undefined;
  StudentDetail: { studentId: number };
  AddGrade: { studentId: number; studentName: string };
  CreateStudent: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppNavigator() {
  const { hydrating, user } = useAppSession();

  if (hydrating) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Chargement de StudentCoreX...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator
        screenOptions={{
          contentStyle: { backgroundColor: theme.colors.background },
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.text,
          headerTitleStyle: { fontWeight: '800' },
          headerShadowVisible: false,
        }}
      >
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        ) : (
          <>
            <Stack.Screen
              name="Dashboard"
              component={DashboardScreen}
              options={{ title: 'StudentCoreX' }}
            />
            <Stack.Screen
              name="Students"
              component={StudentsScreen}
              options={{ title: 'Etudiants' }}
            />
            <Stack.Screen
              name="StudentDetail"
              component={StudentDetailScreen}
              options={{ title: 'Fiche etudiant' }}
            />
            <Stack.Screen
              name="AddGrade"
              component={AddGradeScreen}
              options={{ title: 'Ajouter une note' }}
            />
            <Stack.Screen
              name="CreateStudent"
              component={CreateStudentScreen}
              options={{ title: 'Nouvel etudiant' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppNavigator />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
    gap: 16,
  },
  loadingText: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
});
