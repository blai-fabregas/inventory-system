// ──────────────────────────────────────────────────────────────────────
// types/inventory.ts
// Shared TypeScript types used by the frontend.
// ──────────────────────────────────────────────────────────────────────

export type ItemStatus = 'active' | 'archived' | 'damaged';

export type TransactionType =
  | 'stock_in'
  | 'stock_out'
  | 'adjustment'
  | 'damaged'
  | 'returned';

// ── Core Item interface ───────────────────────────────────────────────
export interface Item {
  id:                  number;
  item_code:           string;
  pup_serial_no:       string;
  inventory_no?:       number | string | null;
  name:                string;
  category_id:         number;
  category_name:       string;
  description:         string;
  quantity:            number;
  unit:                string;
  low_stock_threshold: number;
  location:            string;
  lab_room:            string;
  equipment_condition: string;
  remarks:             string;
  source_sheet:        string;
  status:              ItemStatus;
  created_at:          string;
  updated_at:          string;
  created_by?:         string;
  updated_by?:         string;
}

// ── Form data (for create/update) ────────────────────────────────────
export type ItemFormData = Omit<Item, 'id' | 'created_at' | 'updated_at' | 'category_name'>;

// ── Category ─────────────────────────────────────────────────────────
export interface Category {
  id:          number;
  name:        string;
  description: string;
  created_at:  string;
}

// ── Transaction (stock movement log) ─────────────────────────────────
export interface Transaction {
  id:               number;
  item_id:          number;
  item_name:        string;
  transaction_type: TransactionType;
  quantity_change:  number;
  quantity_before:  number;
  quantity_after:   number;
  reason:           string;
  reference_no:     string;
  performed_by:     string;
  released_by?:     string;
  received_by?:     string;
  transaction_date: string;
}

export type TransactionFormData = Omit<Transaction, 'id' | 'item_name' | 'quantity_before' | 'quantity_after' | 'transaction_date' | 'performed_by' | 'released_by' | 'received_by'>;

// ── API response wrapper ──────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data:    T;
  error?:  string;
}

// ── Dashboard summary ─────────────────────────────────────────────────
export interface InventorySummary {
  category:        string;
  total_items:     number;
  total_quantity:  number;
  low_stock_count: number;
}

// ── Filter state (for the item list page) ────────────────────────────
export interface ItemFilters {
  search?:   string;
  category?: number;
  status?:   ItemStatus;
  page?:     number;
  limit?:    number;
}


export interface RoomBorrowedItem {
  id?: number | null;
  item_id: number;
  item_label: string;
  quantity: number;
}

export interface LabRoom {
  room_no: string;
  room_name: string;
  capacity: number;
  floor_label: string;
  borrowing_id?: number | null;
  student_name?: string | null;
  student_number?: string | null;
  section?: string | null;
  borrowed_item?: string | null;
  borrowed_item_id?: number | null;
  borrowed_quantity?: number | null;
  borrowed_items?: RoomBorrowedItem[];
  borrowed_at?: string | null;
  expected_return_at?: string | null;
  borrowed_by?: string | null;
  notes?: string | null;
  is_occupied: boolean;
}

export interface RoomBorrowPayload {
  student_name: string;
  student_number: string;
  section: string;
  borrowed_item: string;
  borrowed_item_id?: number | null;
  borrowed_quantity?: number;
  borrowed_items?: Array<{ item_id: number; quantity: number }>;
  expected_return_at?: string;
  notes?: string;
}

export interface RoomBorrowingHistory {
  id: number;
  room_no: string;
  student_name: string;
  student_number: string;
  section: string;
  borrowed_item: string;
  borrowed_item_id?: number | null;
  borrowed_quantity?: number | null;
  borrowed_items?: RoomBorrowedItem[];
  borrowed_at: string;
  expected_return_at?: string | null;
  returned_at?: string | null;
  borrowed_by?: string | null;
  returned_by?: string | null;
  notes?: string | null;
}


export interface EquipmentBorrowedItem {
  id?: number | null;
  item_id: number;
  item_label: string;
  quantity: number;
}

export interface EquipmentBorrowingRecord {
  id: number;
  student_name: string;
  student_number: string;
  section: string;
  borrowed_item: string;
  borrowed_items: EquipmentBorrowedItem[];
  borrowed_at: string;
  returned_at?: string | null;
  borrowed_by?: string | null;
  returned_by?: string | null;
  notes?: string | null;
  return_notes?: string | null;
  status: 'borrowed' | 'returned';
}

export interface EquipmentBorrowPayload {
  student_name: string;
  student_number: string;
  section: string;
  borrowed_items: Array<{ item_id: number; quantity: number }>;
  notes?: string;
}

export interface EquipmentReturnPayload {
  returned_at: string;
  return_notes?: string;
}


export type PenaltyStatus = 'active' | 'settled' | 'archived';

export interface PenaltyRecord {
  id: number;
  section: string;
  warning_count: number;
  penalty: string;
  status: PenaltyStatus;
  created_by_name?: string | null;
  updated_by_name?: string | null;
  settled_by_name?: string | null;
  archived_by_name?: string | null;
  created_at: string;
  updated_at?: string | null;
  settled_at?: string | null;
  archived_at?: string | null;
}

export interface PenaltyFormData {
  section: string;
  warning_count: number;
  penalty: string;
}
