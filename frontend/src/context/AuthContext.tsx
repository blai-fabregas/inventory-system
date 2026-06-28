// ──────────────────────────────────────────────────────────────────────
// context/AuthContext.tsx — PostgreSQL-backed authentication context
// ──────────────────────────────────────────────────────────────────────
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { authApi, clearToken, hasToken, saveToken } from '../services/api';

export interface LabUser {
  id: number;
  fullName: string;
  email: string;
  role: 'Administrator' | 'Laboratory Staff' | 'Student Assistant';
  createdAt: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: LabUser['role'];
}

export interface VerifyRegisterPayload {
  email: string;
  otp: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
}

interface AuthContextValue {
  user: LabUser | null;
  users: LabUser[];
  isCheckingSession: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (payload: RegisterPayload) => Promise<boolean>;
  requestRegisterOtp: (payload: RegisterPayload) => Promise<boolean>;
  verifyRegisterOtp: (payload: VerifyRegisterPayload) => Promise<boolean>;
  requestPasswordResetOtp: (payload: ForgotPasswordPayload) => Promise<boolean>;
  resetPassword: (payload: ResetPasswordPayload) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<LabUser | null>(null);
  const [users, setUsers] = useState<LabUser[]>([]);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!hasToken()) {
        setIsCheckingSession(false);
        return;
      }

      try {
        const currentUser = await authApi.me();
        if (!active) return;
        setUser(currentUser);
      } catch {
        clearToken();
        if (!active) return;
        setUser(null);
      } finally {
        if (active) setIsCheckingSession(false);
      }
    }

    restoreSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user) {
      setUsers([]);
      return;
    }

    authApi.users()
      .then(setUsers)
      .catch(() => setUsers([]));
  }, [user]);

  const login = async (email: string, password: string) => {
    try {
      const result = await authApi.login(email, password);
      saveToken(result.token);
      setUser(result.user);
      toast.success(`Welcome, ${result.user.fullName}!`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed.');
      return false;
    }
  };

  const requestRegisterOtp = async (payload: RegisterPayload) => {
    try {
      await authApi.requestRegisterOtp(payload);
      toast.success('Verification code sent to your email.');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send verification code.');
      return false;
    }
  };

  // Backward-compatible name. Registration now sends OTP first.
  const register = async (payload: RegisterPayload) => requestRegisterOtp(payload);

  const verifyRegisterOtp = async (payload: VerifyRegisterPayload) => {
    try {
      const result = await authApi.verifyRegisterOtp(payload);
      saveToken(result.token);
      setUser(result.user);
      toast.success('Email verified. Account created successfully.');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed.');
      return false;
    }
  };

  const requestPasswordResetOtp = async (payload: ForgotPasswordPayload) => {
    try {
      await authApi.requestPasswordResetOtp(payload);
      toast.success('If your email is registered, a reset code was sent.');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send reset code.');
      return false;
    }
  };

  const resetPassword = async (payload: ResetPasswordPayload) => {
    try {
      await authApi.resetPassword(payload);
      toast.success('Password reset successful. Please login.');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Password reset failed.');
      return false;
    }
  };

  const logout = () => {
    clearToken();
    setUser(null);
    setUsers([]);
    toast.success('Logged out.');
  };

  const value = useMemo<AuthContextValue>(() => ({
    user,
    users,
    isCheckingSession,
    login,
    register,
    requestRegisterOtp,
    verifyRegisterOtp,
    requestPasswordResetOtp,
    resetPassword,
    logout,
  }), [user, users, isCheckingSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
