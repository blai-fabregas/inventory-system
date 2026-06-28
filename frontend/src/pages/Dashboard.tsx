// ──────────────────────────────────────────────────────────────────────
// pages/Dashboard.tsx — Landing page with borrowing/return actions
// ──────────────────────────────────────────────────────────────────────
import React, { FormEvent, useMemo, useState } from 'react';
import {
  Package,
  AlertTriangle,
  Wrench,
  ArrowRight,
  ShieldCheck,
  PackageMinus,
  RotateCcw,
  Search,
  Sparkles,
  X,
  ClipboardList,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useActiveEquipmentBorrowings,
  useBorrowEquipment,
  useEquipmentBorrowings,
  useInventorySummary,
  useItems,
  useLowStockItems,
  useReturnEquipment,
  useRoomHistory,
  useRooms,
} from '../hooks/useInventory';
import { useAuth } from '../context/AuthContext';
import type { EquipmentBorrowingRecord, Item } from '../types/inventory';

type BorrowSelection = {
  item_id: string;
  quantity: number;
};

type BorrowForm = {
  student_name: string;
  student_number: string;
  section: string;
  borrowed_items: BorrowSelection[];
  notes: string;
};

type ReturnForm = {
  borrowing_id: string;
  return_time: string;
  return_notes: string;
};

const emptyBorrowForm: BorrowForm = {
  student_name: '',
  student_number: '',
  section: '',
  borrowed_items: [],
  notes: '',
};

const emptyReturnForm: ReturnForm = {
  borrowing_id: '',
  return_time: '',
  return_notes: '',
};

export default function Dashboard() {
  const { user } = useAuth();
  const { data: summary = [], isLoading: loadingSummary } = useInventorySummary();
  const { data: alerts = [], isLoading: loadingAlerts } = useLowStockItems();
  const { data: rooms = [], isLoading: loadingRooms } = useRooms();
  const { data: roomHistory = [], isLoading: loadingRoomHistory } = useRoomHistory();
  const { data: equipmentHistory = [], isLoading: loadingEquipmentHistory } = useEquipmentBorrowings();
  const { data: activeEquipmentBorrowings = [], isLoading: loadingActiveEquipment } = useActiveEquipmentBorrowings();
  const { data: inventoryItems = [] } = useItems({ status: 'active' });
  const borrowEquipment = useBorrowEquipment();
  const returnEquipment = useReturnEquipment();

  const [borrowModalOpen, setBorrowModalOpen] = useState(false);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [borrowForm, setBorrowForm] = useState<BorrowForm>(emptyBorrowForm);
  const [returnForm, setReturnForm] = useState<ReturnForm>(emptyReturnForm);
  const [inventorySearch, setInventorySearch] = useState('');

  const totalItems = summary.reduce((acc, s) => acc + s.total_items, 0);
  const categoryCount = summary.length;
  const defectCount = alerts.length;

  const filteredInventoryItems = useMemo(() => {
    const query = inventorySearch.trim().toLowerCase();
    if (!query) return inventoryItems;

    return inventoryItems.filter((item) => {
      const haystack = [
        item.name,
        item.category_name,
        item.item_code,
        item.pup_serial_no,
        item.inventory_no,
        item.description,
        item.location,
        item.lab_room,
        item.equipment_condition,
        item.remarks,
        item.source_sheet,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [inventoryItems, inventorySearch]);

  const inventoryGroups = useMemo(() => groupItemsForSelect(filteredInventoryItems), [filteredInventoryItems]);
  const selectedBorrowedItemIds = useMemo(() => new Set(borrowForm.borrowed_items.map((entry) => Number(entry.item_id))), [borrowForm.borrowed_items]);

  const countBorrowedItems = (record: { borrowed_items?: Array<{ quantity?: number | null }> | null; borrowed_quantity?: number | null }) => {
    if (Array.isArray(record.borrowed_items) && record.borrowed_items.length > 0) {
      return record.borrowed_items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity || 1)), 0);
    }

    return Math.max(1, Number(record.borrowed_quantity || 1));
  };

  const borrowedCount =
    rooms
      .filter((room) => room.is_occupied)
      .reduce((acc, room) => acc + countBorrowedItems(room), 0) +
    activeEquipmentBorrowings.reduce((acc, record) => acc + countBorrowedItems(record), 0);

  const returnedCount =
    roomHistory
      .filter((record) => Boolean(record.returned_at))
      .reduce((acc, record) => acc + countBorrowedItems(record), 0) +
    equipmentHistory
      .filter((record) => Boolean(record.returned_at))
      .reduce((acc, record) => acc + countBorrowedItems(record), 0);

  const loadingBorrowed = loadingRooms || loadingActiveEquipment;
  const loadingReturned = loadingRoomHistory || loadingEquipmentHistory;

  function closeBorrowModal() {
    if (borrowEquipment.isPending) return;
    setBorrowModalOpen(false);
    setBorrowForm(emptyBorrowForm);
    setInventorySearch('');
  }

  function closeReturnModal() {
    if (returnEquipment.isPending) return;
    setReturnModalOpen(false);
    setReturnForm(emptyReturnForm);
  }

  function handleItemToggle(item: Item, checked: boolean) {
    setBorrowForm((prev) => {
      if (!checked) {
        return {
          ...prev,
          borrowed_items: prev.borrowed_items.filter((entry) => Number(entry.item_id) !== item.id),
        };
      }

      const exists = prev.borrowed_items.some((entry) => Number(entry.item_id) === item.id);
      if (exists) return prev;

      return {
        ...prev,
        borrowed_items: [...prev.borrowed_items, { item_id: String(item.id), quantity: 1 }],
      };
    });
  }

  function handleItemQuantityChange(item: Item, quantity: number) {
    const limit = getItemLimit(item);
    const nextQuantity = Math.max(1, Math.min(limit, Number(quantity || 1)));

    setBorrowForm((prev) => ({
      ...prev,
      borrowed_items: prev.borrowed_items.map((entry) =>
        Number(entry.item_id) === item.id ? { ...entry, quantity: nextQuantity } : entry,
      ),
    }));
  }

  function getItemLimit(item: Item) {
    return Math.max(0, Number(item.quantity || 0));
  }

  function getSelectedQuantity(itemId: number) {
    return borrowForm.borrowed_items.find((entry) => Number(entry.item_id) === itemId)?.quantity || 1;
  }

  async function submitBorrowItems(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const selectedEntries = borrowForm.borrowed_items
      .map((entry) => ({ item_id: Number(entry.item_id), quantity: Math.max(1, Number(entry.quantity || 1)) }))
      .filter((entry) => entry.item_id > 0);

    if (!selectedEntries.length) {
      window.alert('Please select at least one inventory item.');
      return;
    }

    await borrowEquipment.mutateAsync({
      student_name: borrowForm.student_name.trim(),
      student_number: borrowForm.student_number.trim(),
      section: borrowForm.section.trim(),
      borrowed_items: selectedEntries,
      notes: borrowForm.notes.trim(),
    });

    closeBorrowModal();
  }

  async function submitReturnItems(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const borrowingId = Number(returnForm.borrowing_id);
    if (!borrowingId) {
      window.alert('Please select a borrowed item record to return.');
      return;
    }

    if (!returnForm.return_time) {
      window.alert('Please enter the return time.');
      return;
    }

    await returnEquipment.mutateAsync({
      id: borrowingId,
      payload: {
        returned_at: buildPhilippineDateTime(returnForm.return_time),
        return_notes: returnForm.return_notes.trim(),
      },
    });

    closeReturnModal();
  }

  const selectedReturnRecord = activeEquipmentBorrowings.find((record) => record.id === Number(returnForm.borrowing_id));

  return (
    <div className="page-shell">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-orange-500 via-orange-600 to-amber-500 p-6 text-white shadow-2xl shadow-orange-200 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 dark:shadow-black/30 sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.26),_transparent_32%),radial-gradient(circle_at_bottom_right,_rgba(251,191,36,0.26),_transparent_34%)] dark:bg-[radial-gradient(circle_at_top_left,_rgba(249,115,22,0.28),_transparent_32%),radial-gradient(circle_at_bottom_right,_rgba(15,23,42,0.85),_transparent_34%)]" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur">
              <ShieldCheck size={15} /> Logged in as {user?.role}
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Welcome, {user?.fullName?.split(' ')[0] || 'User'}.</h1>
              <p className="mt-2 max-w-2xl text-sm text-orange-50 sm:text-base dark:text-slate-300">
                Here is the current status of your Room 301 laboratory inventory, ready for daily monitoring and borrowing records.
              </p>
            </div>
          </div>
          <Link to="/items" className="primary-button bg-white text-orange-700 shadow-black/10 hover:bg-orange-50 dark:bg-orange-500 dark:text-white dark:hover:bg-orange-600">
            Manage Inventory <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard icon={<Package />} label="Inventory Records" value={totalItems} loading={loadingSummary} tone="orange" />
        <StatCard icon={<Wrench />} label="Categories" value={categoryCount} loading={loadingSummary} tone="gold" />
        <StatCard icon={<AlertTriangle />} label="Defects" value={defectCount} loading={loadingAlerts} tone="red" />
        <StatCard icon={<PackageMinus />} label="Borrowed Items" value={borrowedCount} loading={loadingBorrowed} tone="blue" />
        <StatCard icon={<RotateCcw />} label="Returned Items" value={returnedCount} loading={loadingReturned} tone="green" />
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <ActionCard
          icon={<PackageMinus size={23} />}
          title="Borrow Items"
          description="Open a borrowing form for equipment only. This does not require a return time."
          buttonLabel="Borrow Item"
          onClick={() => setBorrowModalOpen(true)}
        />
        <ActionCard
          icon={<RotateCcw size={23} />}
          title="Return Items"
          description="Select an active borrowing record, enter the return time, and restore stock automatically."
          buttonLabel="Return Item"
          onClick={() => setReturnModalOpen(true)}
        />
      </section>

      {borrowModalOpen && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitBorrowItems}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[2rem] border border-orange-100 bg-white p-6 shadow-2xl shadow-orange-950/20 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/30">
                  <PackageMinus size={20} />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-600 dark:text-orange-300">Dashboard Borrowing</p>
                  <h3 className="text-xl font-black text-slate-950 dark:text-white">Borrow inventory items</h3>
                </div>
              </div>
              <button type="button" onClick={closeBorrowModal} className="secondary-button !h-10 !w-10 !rounded-2xl !p-0">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Student name
                <input
                  value={borrowForm.student_name}
                  onChange={(e) => setBorrowForm((prev) => ({ ...prev, student_name: e.target.value }))}
                  className="form-input mt-1"
                  placeholder="e.g., Carlo Paule"
                  required
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Student number
                <input
                  value={borrowForm.student_number}
                  onChange={(e) => setBorrowForm((prev) => ({ ...prev, student_number: e.target.value }))}
                  className="form-input mt-1"
                  placeholder="e.g., 2023-00176-MN-0"
                  required
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Section
                <input
                  value={borrowForm.section}
                  onChange={(e) => setBorrowForm((prev) => ({ ...prev, section: e.target.value }))}
                  className="form-input mt-1"
                  placeholder="e.g., BSCpE 3-6"
                  required
                />
              </label>

              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Inventory items / serial codes
                </p>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-orange-400" size={15} />
                  <input
                    value={inventorySearch}
                    onChange={(e) => setInventorySearch(e.target.value)}
                    className="form-input pl-9"
                    placeholder="Search item name, serial code, category..."
                  />
                </div>

                <div className="max-h-72 space-y-3 overflow-y-auto rounded-2xl border border-orange-100 bg-orange-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                  {inventoryGroups.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-4 text-center text-xs font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-500">
                      No inventory item or serial code matched your search.
                    </div>
                  )}

                  {inventoryGroups.map((group) => (
                    <div key={group.label} className="space-y-2">
                      <p className="text-[11px] font-black uppercase tracking-wide text-orange-600 dark:text-orange-300">{group.label}</p>
                      {group.items.map((item) => {
                        const limit = getItemLimit(item);
                        const checked = selectedBorrowedItemIds.has(item.id);
                        const disabled = limit <= 0 && !checked;

                        return (
                          <div key={item.id} className="rounded-2xl border border-white bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950">
                            <label className="flex items-start gap-3 text-sm font-bold text-slate-700 dark:text-slate-100">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
                                onChange={(e) => handleItemToggle(item, e.target.checked)}
                                className="mt-1 h-4 w-4 rounded border-orange-300 text-orange-600 focus:ring-orange-500"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate">{makeItemLabel(item)}</span>
                                <span className="block text-[11px] font-semibold text-slate-400 dark:text-slate-500">Available: {limit}</span>
                              </span>
                            </label>

                            {checked && (
                              <div className="mt-2 flex items-center justify-between gap-3 pl-7">
                                <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">Quantity</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={Math.max(1, limit)}
                                  value={getSelectedQuantity(item.id)}
                                  onChange={(e) => handleItemQuantityChange(item, Number(e.target.value))}
                                  className="form-input h-9 w-24 text-center"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Notes
                <textarea
                  value={borrowForm.notes}
                  onChange={(e) => setBorrowForm((prev) => ({ ...prev, notes: e.target.value }))}
                  className="form-input mt-1 min-h-20 resize-none"
                  placeholder="Optional notes"
                />
              </label>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeBorrowModal} className="flex-1 rounded-2xl border border-orange-100 bg-white px-4 py-3 font-black text-slate-600 transition hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                  Cancel
                </button>
                <button type="submit" className="primary-button flex-1" disabled={borrowEquipment.isPending}>
                  <Sparkles size={16} />
                  {borrowEquipment.isPending ? 'Saving...' : 'Save Borrowing'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {returnModalOpen && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitReturnItems}
            className="w-full max-w-xl overflow-hidden rounded-[2rem] border border-orange-100 bg-white p-6 shadow-2xl shadow-orange-950/20 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                  <RotateCcw size={20} />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-300">Dashboard Return</p>
                  <h3 className="text-xl font-black text-slate-950 dark:text-white">Return borrowed items</h3>
                </div>
              </div>
              <button type="button" onClick={closeReturnModal} className="secondary-button !h-10 !w-10 !rounded-2xl !p-0">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Borrowing record
                <select
                  value={returnForm.borrowing_id}
                  onChange={(e) => setReturnForm((prev) => ({ ...prev, borrowing_id: e.target.value }))}
                  className="form-input mt-1"
                  required
                >
                  <option value="">Select active borrowed items</option>
                  {activeEquipmentBorrowings.map((record) => (
                    <option key={record.id} value={record.id}>
                      {record.student_name} · {record.section} · {record.borrowed_item}
                    </option>
                  ))}
                </select>
              </label>

              {selectedReturnRecord && <ReturnPreview record={selectedReturnRecord} />}

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Return time
                <input
                  type="time"
                  value={returnForm.return_time}
                  onChange={(e) => setReturnForm((prev) => ({ ...prev, return_time: e.target.value }))}
                  className="form-input mt-1"
                  required
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Return notes
                <textarea
                  value={returnForm.return_notes}
                  onChange={(e) => setReturnForm((prev) => ({ ...prev, return_notes: e.target.value }))}
                  className="form-input mt-1 min-h-20 resize-none"
                  placeholder="Optional return notes"
                />
              </label>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeReturnModal} className="flex-1 rounded-2xl border border-orange-100 bg-white px-4 py-3 font-black text-slate-600 transition hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                  Cancel
                </button>
                <button type="submit" className="primary-button flex-1" disabled={returnEquipment.isPending || activeEquipmentBorrowings.length === 0}>
                  <RotateCcw size={16} />
                  {returnEquipment.isPending ? 'Returning...' : 'Return Items'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  loading: boolean;
  tone?: 'orange' | 'green' | 'gold' | 'red' | 'blue';
}

function StatCard({ icon, label, value, loading, tone = 'orange' }: StatCardProps) {
  const tones = {
    orange: 'from-orange-500 to-amber-400 bg-orange-50 text-orange-700 dark:bg-orange-400/10 dark:text-orange-300',
    green: 'from-emerald-500 to-green-400 bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
    gold: 'from-amber-500 to-yellow-400 bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300',
    red: 'from-red-500 to-orange-400 bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300',
    blue: 'from-sky-500 to-blue-400 bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300',
  };

  const toneParts = tones[tone].split(' ');

  return (
    <div className="soft-card relative overflow-hidden p-5">
      <div className={`absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${toneParts.slice(0, 2).join(' ')} opacity-15`} />
      <div className="relative flex items-center gap-4">
        <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${toneParts.slice(2).join(' ')}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="muted-text text-xs font-bold uppercase tracking-wide">{label}</p>
          {loading ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded-xl bg-orange-50 dark:bg-slate-800" />
          ) : (
            <p className="text-3xl font-black text-slate-950 dark:text-white">{value.toLocaleString()}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ActionCard({ icon, title, description, buttonLabel, onClick }: { icon: React.ReactNode; title: string; description: string; buttonLabel: string; onClick: () => void }) {
  return (
    <div className="soft-card relative overflow-hidden p-5">
      <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-orange-100/70 dark:bg-orange-400/10" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-orange-700 ring-1 ring-orange-100 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/20">
            {icon}
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-950 dark:text-white">{title}</h2>
            <p className="mt-1 max-w-xl text-sm font-semibold text-slate-500 dark:text-slate-400">{description}</p>
          </div>
        </div>
        <button type="button" onClick={onClick} className="primary-button shrink-0">
          <ClipboardList size={17} /> {buttonLabel}
        </button>
      </div>
    </div>
  );
}

function ReturnPreview({ record }: { record: EquipmentBorrowingRecord }) {
  return (
    <div className="rounded-2xl border border-orange-100 bg-orange-50/70 p-4 text-sm dark:border-slate-800 dark:bg-slate-900/70">
      <p className="font-black text-slate-900 dark:text-white">{record.student_name}</p>
      <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
        {record.student_number} · {record.section}
      </p>
      <p className="mt-2 text-xs font-black uppercase tracking-wide text-orange-600 dark:text-orange-300">Borrowed items</p>
      <p className="mt-1 font-semibold text-slate-700 dark:text-slate-200">{record.borrowed_item}</p>
    </div>
  );
}

const PH_TIME_ZONE = 'Asia/Manila';

function buildPhilippineDateTime(timeValue: string) {
  const today = getPhilippineDateString();
  return `${today}T${timeValue}:00+08:00`;
}

function getPhilippineDateString() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PH_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === 'year')?.value || '2026';
  const month = parts.find((part) => part.type === 'month')?.value || '01';
  const day = parts.find((part) => part.type === 'day')?.value || '01';

  return `${year}-${month}-${day}`;
}

function makeItemLabel(item: Item) {
  const code = item.pup_serial_no || item.item_code || `Item #${item.id}`;
  return `${item.name} (${code})`;
}

function groupItemsForSelect(items: Item[]) {
  const map = new Map<string, Item[]>();

  items
    .filter((item) => item.status !== 'archived')
    .sort((a, b) => `${a.category_name} ${a.name}`.localeCompare(`${b.category_name} ${b.name}`))
    .forEach((item) => {
      const label = `${item.category_name || 'Uncategorized'} · ${item.name || 'Unnamed Item'}`;
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(item);
    });

  return Array.from(map.entries()).map(([label, groupedItems]) => ({
    label,
    items: groupedItems.sort((a, b) => makeItemLabel(a).localeCompare(makeItemLabel(b))),
  }));
}
