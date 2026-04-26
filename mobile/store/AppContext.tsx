import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { AuthUser } from '../types';

const TOKEN_KEY = 'studentcore_token';
const USER_KEY = 'studentcore_user';

type SessionContextValue = {
  user: AuthUser | null;
  token: string | null;
  hydrating: boolean;
  saveSession: (nextToken: string, nextUser: AuthUser) => Promise<void>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [hydrating, setHydrating] = useState(true);

  useEffect(() => {
    const restore = async () => {
      try {
        const [storedToken, storedUser] = await AsyncStorage.multiGet([TOKEN_KEY, USER_KEY]);
        const nextToken = storedToken[1];
        const nextUser = storedUser[1] ? (JSON.parse(storedUser[1]) as AuthUser) : null;
        setToken(nextToken || null);
        setUser(nextUser);
      } finally {
        setHydrating(false);
      }
    };

    restore();
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      token,
      hydrating,
      saveSession: async (nextToken, nextUser) => {
        setToken(nextToken);
        setUser(nextUser);
        await AsyncStorage.multiSet([
          [TOKEN_KEY, nextToken],
          [USER_KEY, JSON.stringify(nextUser)],
        ]);
      },
      logout: async () => {
        setToken(null);
        setUser(null);
        await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
      },
    }),
    [hydrating, token, user]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useAppSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useAppSession must be used within AppProvider');
  }
  return context;
}
