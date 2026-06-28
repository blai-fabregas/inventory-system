// ──────────────────────────────────────────────────────────────────────
// services/api.ts
// PostgreSQL-backed API client for the Lab Inventory web app.
// React talks to the Express backend; the backend talks to PostgreSQL.
// ──────────────────────────────────────────────────────────────────────
import axios from 'axios';
import type {
  Item,
  ItemFormData,
  ItemFilters,
  Category,
  Transaction,
  TransactionFormData,
  InventorySummary,
  LabRoom,
  RoomBorrowPayload,
  RoomBorrowingHistory,
  PenaltyRecord,
  PenaltyFormData,
  EquipmentBorrowingRecord,
  EquipmentBorrowPayload,
  EquipmentReturnPayload,
} from '../types/inventory';

import type { LabUser, RegisterPayload, VerifyRegisterPayload, ForgotPasswordPayload, ResetPasswordPayload } from '../context/AuthContext';

const TOKEN_KEY = 'lab-inventory.auth.token';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || error.message || 'Request failed.';
    return Promise.reject(new Error(message));
  },
);

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function hasToken() {
  return Boolean(localStorage.getItem(TOKEN_KEY));
}

// ──────────────────────────────────────────────────────────────────────
// AUTHENTICATION
// ──────────────────────────────────────────────────────────────────────
export const authApi = {
  login: async (email: string, password: string): Promise<{ token: string; user: LabUser }> => {
    const { data } = await apiClient.post('/auth/login', { email, password });
    return data;
  },

  register: async (payload: RegisterPayload): Promise<{ ok: boolean; message: string; email: string }> => {
    const { data } = await apiClient.post('/auth/register', payload);
    return data;
  },

  requestRegisterOtp: async (payload: RegisterPayload): Promise<{ ok: boolean; message: string; email: string }> => {
    const { data } = await apiClient.post('/auth/register/request-otp', payload);
    return data;
  },

  verifyRegisterOtp: async (payload: VerifyRegisterPayload): Promise<{ token: string; user: LabUser }> => {
    const { data } = await apiClient.post('/auth/register/verify', payload);
    return data;
  },

  requestPasswordResetOtp: async (payload: ForgotPasswordPayload): Promise<{ ok: boolean; message: string }> => {
    const { data } = await apiClient.post('/auth/forgot-password/request-otp', payload);
    return data;
  },

  resetPassword: async (payload: ResetPasswordPayload): Promise<{ ok: boolean; message: string }> => {
    const { data } = await apiClient.post('/auth/forgot-password/reset', payload);
    return data;
  },

  me: async (): Promise<LabUser> => {
    const { data } = await apiClient.get('/auth/me');
    return data;
  },

  users: async (): Promise<LabUser[]> => {
    const { data } = await apiClient.get('/auth/users');
    return data;
  },
};

// ──────────────────────────────────────────────────────────────────────
// ITEMS
// ──────────────────────────────────────────────────────────────────────
export const itemsApi = {
  getAll: async (filters?: ItemFilters): Promise<Item[]> => {
    const { data } = await apiClient.get('/items', {
      params: {
        search: filters?.search || undefined,
        category: filters?.category || undefined,
        status: filters?.status || undefined,
      },
    });
    return data;
  },

  getById: async (id: number): Promise<Item> => {
    const { data } = await apiClient.get(`/items/${id}`);
    return data;
  },

  create: async (data: ItemFormData): Promise<{ id: number }> => {
    const response = await apiClient.post('/items', data);
    return response.data;
  },

  update: async (id: number, data: Partial<ItemFormData>): Promise<void> => {
    await apiClient.put(`/items/${id}`, data);
  },

  archive: async (id: number): Promise<void> => {
    await apiClient.patch(`/items/${id}/archive`);
  },

  getLowStock: async (): Promise<Item[]> => {
    const { data } = await apiClient.get('/items/low-stock');
    return data;
  },
};

// ──────────────────────────────────────────────────────────────────────
// CATEGORIES
// ──────────────────────────────────────────────────────────────────────
export const categoriesApi = {
  getAll: async (): Promise<Category[]> => {
    const { data } = await apiClient.get('/categories');
    return data;
  },

  create: async (data: Pick<Category, 'name' | 'description'>): Promise<void> => {
    await apiClient.post('/categories', data);
  },
};

// ──────────────────────────────────────────────────────────────────────
// TRANSACTIONS
// ──────────────────────────────────────────────────────────────────────
export const transactionsApi = {
  getAll: async (): Promise<Transaction[]> => {
    const { data } = await apiClient.get('/transactions');
    return data;
  },

  getByItem: async (itemId: number): Promise<Transaction[]> => {
    const { data } = await apiClient.get(`/transactions/item/${itemId}`);
    return data;
  },

  create: async (data: TransactionFormData): Promise<void> => {
    await apiClient.post('/transactions', data);
  },
};

export const roomsApi = {
  getAll: async (): Promise<LabRoom[]> => {
    const { data } = await apiClient.get('/rooms');
    return data;
  },

  getHistory: async (): Promise<RoomBorrowingHistory[]> => {
    const { data } = await apiClient.get('/rooms/history');
    return data;
  },

  borrow: async (roomNo: string, payload: RoomBorrowPayload): Promise<void> => {
    await apiClient.post(`/rooms/${roomNo}/borrow`, payload);
  },

  updateBorrowing: async (roomNo: string, payload: RoomBorrowPayload): Promise<void> => {
    await apiClient.patch(`/rooms/${roomNo}/borrow`, payload);
  },

  returnRoom: async (roomNo: string): Promise<void> => {
    await apiClient.post(`/rooms/${roomNo}/return`);
  },
};

// ──────────────────────────────────────────────────────────────────────
// REPORTS
// ──────────────────────────────────────────────────────────────────────
export const reportsApi = {
  getSummary: async (): Promise<InventorySummary[]> => {
    const { data } = await apiClient.get('/reports/summary');
    return data;
  },
};


// ──────────────────────────────────────────────────────────────────────
// PENALTIES
// ──────────────────────────────────────────────────────────────────────
export const penaltiesApi = {
  getAll: async (): Promise<PenaltyRecord[]> => {
    const { data } = await apiClient.get('/penalties');
    return data;
  },

  create: async (payload: PenaltyFormData): Promise<PenaltyRecord> => {
    const { data } = await apiClient.post('/penalties', payload);
    return data;
  },

  update: async (id: number, payload: PenaltyFormData): Promise<PenaltyRecord> => {
    const { data } = await apiClient.put(`/penalties/${id}`, payload);
    return data;
  },

  settle: async (id: number): Promise<PenaltyRecord> => {
    const { data } = await apiClient.patch(`/penalties/${id}/settle`);
    return data;
  },

  archive: async (id: number): Promise<PenaltyRecord> => {
    const { data } = await apiClient.patch(`/penalties/${id}/archive`);
    return data;
  },
};

export const equipmentBorrowingsApi = {
  getAll: async (): Promise<EquipmentBorrowingRecord[]> => {
    const { data } = await apiClient.get('/equipment-borrowings');
    return data;
  },

  getActive: async (): Promise<EquipmentBorrowingRecord[]> => {
    const { data } = await apiClient.get('/equipment-borrowings/active');
    return data;
  },

  borrow: async (payload: EquipmentBorrowPayload): Promise<void> => {
    await apiClient.post('/equipment-borrowings/borrow', payload);
  },

  returnItems: async (id: number, payload: EquipmentReturnPayload): Promise<void> => {
    await apiClient.patch(`/equipment-borrowings/${id}/return`, payload);
  },
};
