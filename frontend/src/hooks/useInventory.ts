// ──────────────────────────────────────────────────────────────────────
// hooks/useInventory.ts  —  React Query hooks for all inventory data
// ──────────────────────────────────────────────────────────────────────
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { itemsApi, categoriesApi, transactionsApi, reportsApi, roomsApi, penaltiesApi, equipmentBorrowingsApi } from '../services/api';
import type { ItemFormData, ItemFilters, TransactionFormData, RoomBorrowPayload, PenaltyFormData, EquipmentBorrowPayload, EquipmentReturnPayload } from '../types/inventory';

// ── Query key constants (for cache invalidation) ──────────────────────
export const QUERY_KEYS = {
  rooms: ['rooms'],
  roomHistory: ['rooms', 'history'],
  items:        (filters?: ItemFilters) => ['items', filters],
  item:         (id: number) => ['items', id],
  lowStock:     ['items', 'low-stock'],
  categories:   ['categories'],
  transactions: ['transactions'],
  itemHistory:  (id: number) => ['transactions', 'item', id],
  summary:      ['reports', 'summary'],
  penalties:    ['penalties'],
  equipmentBorrowings: ['equipment-borrowings'],
  activeEquipmentBorrowings: ['equipment-borrowings', 'active'],
} as const;

// ──────────────────────────────────────────────────────────────────────
// ITEMS
// ──────────────────────────────────────────────────────────────────────

/** Fetch all items (with optional filters) */
export function useItems(filters?: ItemFilters) {
  return useQuery({
    queryKey: QUERY_KEYS.items(filters),
    queryFn:  () => itemsApi.getAll(filters),
    staleTime: 30_000, // 30 seconds
  });
}

/** Fetch a single item */
export function useItem(id: number) {
  return useQuery({
    queryKey: QUERY_KEYS.item(id),
    queryFn:  () => itemsApi.getById(id),
    enabled:  !!id,
  });
}

/** Fetch low-stock items */
export function useLowStockItems() {
  return useQuery({
    queryKey: QUERY_KEYS.lowStock,
    queryFn:  itemsApi.getLowStock,
    refetchInterval: 60_000, // Auto-refresh every 1 minute
  });
}

/** Create item mutation */
export function useCreateItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ItemFormData) => itemsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] });
      toast.success('Item added successfully!');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/** Update item mutation */
export function useUpdateItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ItemFormData> }) =>
      itemsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] });
      toast.success('Item updated!');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/** Archive item mutation */
export function useArchiveItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => itemsApi.archive(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] });
      toast.success('Item archived.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ──────────────────────────────────────────────────────────────────────
// CATEGORIES
// ──────────────────────────────────────────────────────────────────────

export function useCategories() {
  return useQuery({
    queryKey: QUERY_KEYS.categories,
    queryFn:  categoriesApi.getAll,
    staleTime: 300_000, // 5 minutes — categories change rarely
  });
}

// ──────────────────────────────────────────────────────────────────────
// TRANSACTIONS
// ──────────────────────────────────────────────────────────────────────

export function useTransactions() {
  return useQuery({
    queryKey: QUERY_KEYS.transactions,
    queryFn:  transactionsApi.getAll,
  });
}

export function useItemHistory(itemId: number) {
  return useQuery({
    queryKey: QUERY_KEYS.itemHistory(itemId),
    queryFn:  () => transactionsApi.getByItem(itemId),
    enabled:  !!itemId,
  });
}

/** Log a stock movement */
export function useLogTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: TransactionFormData) => transactionsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Stock movement recorded!');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ──────────────────────────────────────────────────────────────────────
// REPORTS
// ──────────────────────────────────────────────────────────────────────

export function useInventorySummary() {
  return useQuery({
    queryKey: QUERY_KEYS.summary,
    queryFn:  reportsApi.getSummary,
    staleTime: 60_000,
  });
}

export function useRooms() {
  return useQuery({
    queryKey: QUERY_KEYS.rooms,
    queryFn: roomsApi.getAll,
    refetchInterval: 30_000,
  });
}

export function useRoomHistory() {
  return useQuery({
    queryKey: QUERY_KEYS.roomHistory,
    queryFn: roomsApi.getHistory,
  });
}

export function useBorrowRoom() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ roomNo, data }: { roomNo: string; data: RoomBorrowPayload }) =>
      roomsApi.borrow(roomNo, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.rooms });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.roomHistory });
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Room borrowing saved!');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useReturnRoom() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (roomNo: string) => roomsApi.returnRoom(roomNo),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.rooms });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.roomHistory });
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Room returned, equipment quantity restored.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateRoomBorrowing() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ roomNo, data }: { roomNo: string; data: RoomBorrowPayload }) =>
      roomsApi.updateBorrowing(roomNo, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.rooms });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.roomHistory });
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Room borrowing updated!');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ──────────────────────────────────────────────────────────────────────
// PENALTIES
// ──────────────────────────────────────────────────────────────────────
export function usePenalties() {
  return useQuery({
    queryKey: QUERY_KEYS.penalties,
    queryFn: penaltiesApi.getAll,
  });
}

export function useCreatePenalty() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (payload: PenaltyFormData) => penaltiesApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.penalties });
      toast.success('Penalty record added.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}


export function useUpdatePenalty() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: PenaltyFormData }) => penaltiesApi.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.penalties });
      toast.success('Penalty record updated.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useSettlePenalty() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => penaltiesApi.settle(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.penalties });
      toast.success('Penalty settled.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useArchivePenalty() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => penaltiesApi.archive(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.penalties });
      toast.success('Penalty archived.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useEquipmentBorrowings() {
  return useQuery({
    queryKey: QUERY_KEYS.equipmentBorrowings,
    queryFn: equipmentBorrowingsApi.getAll,
  });
}

export function useActiveEquipmentBorrowings() {
  return useQuery({
    queryKey: QUERY_KEYS.activeEquipmentBorrowings,
    queryFn: equipmentBorrowingsApi.getActive,
    refetchInterval: 30_000,
  });
}

export function useBorrowEquipment() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (payload: EquipmentBorrowPayload) => equipmentBorrowingsApi.borrow(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.equipmentBorrowings });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.activeEquipmentBorrowings });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.summary });
      toast.success('Items borrowed successfully.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useReturnEquipment() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: EquipmentReturnPayload }) =>
      equipmentBorrowingsApi.returnItems(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.equipmentBorrowings });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.activeEquipmentBorrowings });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.summary });
      toast.success('Items returned and stock restored.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
