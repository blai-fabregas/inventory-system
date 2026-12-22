import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Edit3, RefreshCcw, Search, Sparkles, UserPlus, X } from 'lucide-react';
import {
  useBorrowRoom,
  useItems,
  useReturnRoom,
  useRooms,
  useUpdateRoomBorrowing,
} from '../../hooks/useInventory';
import type { Item, LabRoom } from '../../types/inventory';

type BorrowSelection = {
  item_id: string;
  quantity: number;
};

type RoomForm = {
  student_name: string;
  student_number: string;
  section: string;
  borrowed_items: BorrowSelection[];
  borrowed_item: string;
  expected_return_time: string;
  notes: string;
};

const emptyForm: RoomForm = {
  student_name: '',
  student_number: '',
  section: '',
  borrowed_items: [],
  borrowed_item: '',
  expected_return_time: '',
  notes: '',
};

const ROOM_ORDER = ['300', '310', '311', '312', '313', '314', '315', '316'];

type RoomSidebarPanelProps = {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
};

export default function RoomSidebarPanel({
  mobileOpen = false,
  onMobileClose,
}: RoomSidebarPanelProps) {
  const { data: rooms = [] } = useRooms();
  const { data: inventoryItems = [] } = useItems({ status: 'active' });
  const borrowRoom = useBorrowRoom();
  const updateRoom = useUpdateRoomBorrowing();
  const returnRoom = useReturnRoom();

  const [selectedRoom, setSelectedRoom] = useState<LabRoom | null>(null);
  const [form, setForm] = useState<RoomForm>(emptyForm);
  const [inventorySearch, setInventorySearch] = useState('');

  const orderedRooms = useMemo(() => {
    return ROOM_ORDER
      .map((roomNo) => rooms.find((room) => room.room_no === roomNo))
      .filter(Boolean) as LabRoom[];
  }, [rooms]);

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

  const selectedBorrowedItemIds = useMemo(() => {
    return new Set(form.borrowed_items.map((entry) => Number(entry.item_id)));
  }, [form.borrowed_items]);

  const occupiedCount = orderedRooms.filter((room) => room.is_occupied).length;
  const availableCount = orderedRooms.length - occupiedCount;

  function openBorrow(room: LabRoom) {
    setSelectedRoom(room);
    setForm(emptyForm);
    setInventorySearch('');
  }

  function openEdit(room: LabRoom) {
    setSelectedRoom(room);
    setInventorySearch('');
    const borrowedItems = Array.isArray(room.borrowed_items) && room.borrowed_items.length
      ? room.borrowed_items.map((item) => ({
          item_id: String(item.item_id),
          quantity: Math.max(1, Number(item.quantity || 1)),
        }))
      : room.borrowed_item_id
        ? [{
            item_id: String(room.borrowed_item_id),
            quantity: Math.max(1, Number(room.borrowed_quantity || 1)),
          }]
        : [];

    setForm({
      student_name: room.student_name || '',
      student_number: room.student_number || '',
      section: room.section || '',
      borrowed_items: borrowedItems,
      borrowed_item: room.borrowed_item || '',
      expected_return_time: toTimeInput(room.expected_return_at),
      notes: room.notes || '',
    });
  }

  function closeModal() {
    setSelectedRoom(null);
    setForm(emptyForm);
    setInventorySearch('');
  }

  function handleItemToggle(item: Item, checked: boolean) {
    setForm((prev) => {
      if (!checked) {
        const nextItems = prev.borrowed_items.filter((entry) => Number(entry.item_id) !== item.id);
        return {
          ...prev,
          borrowed_items: nextItems,
          borrowed_item: buildBorrowedSummary(nextItems, inventoryItems),
        };
      }

      const exists = prev.borrowed_items.some((entry) => Number(entry.item_id) === item.id);
      const nextItems = exists
        ? prev.borrowed_items
        : [...prev.borrowed_items, { item_id: String(item.id), quantity: 1 }];

      return {
        ...prev,
        borrowed_items: nextItems,
        borrowed_item: buildBorrowedSummary(nextItems, inventoryItems),
      };
    });
  }

  function handleItemQuantityChange(item: Item, quantity: number) {
    const limit = getItemLimit(item);
    const nextQuantity = Math.max(1, Math.min(limit, Number(quantity || 1)));

    setForm((prev) => {
      const nextItems = prev.borrowed_items.map((entry) =>
        Number(entry.item_id) === item.id ? { ...entry, quantity: nextQuantity } : entry,
      );

      return {
        ...prev,
        borrowed_items: nextItems,
        borrowed_item: buildBorrowedSummary(nextItems, inventoryItems),
      };
    });
  }

  function getCurrentBorrowedQuantityForItem(itemId: number) {
    if (!selectedRoom?.is_occupied) return 0;

    if (Array.isArray(selectedRoom.borrowed_items) && selectedRoom.borrowed_items.length) {
      return selectedRoom.borrowed_items
        .filter((entry) => Number(entry.item_id) === itemId)
        .reduce((sum, entry) => sum + Math.max(1, Number(entry.quantity || 1)), 0);
    }

    return selectedRoom.borrowed_item_id === itemId
      ? Math.max(1, Number(selectedRoom.borrowed_quantity || 1))
      : 0;
  }

  function getItemLimit(item: Item) {
    return Math.max(0, Number(item.quantity || 0) + getCurrentBorrowedQuantityForItem(item.id));
  }

  function getSelectedQuantity(itemId: number) {
    return form.borrowed_items.find((entry) => Number(entry.item_id) === itemId)?.quantity || 1;
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedRoom) return;

    const selectedEntries = form.borrowed_items
      .map((entry) => ({
        item_id: Number(entry.item_id),
        quantity: Math.max(1, Number(entry.quantity || 1)),
      }))
      .filter((entry) => entry.item_id > 0);

    if (!selectedEntries.length) {
      window.alert('Please select at least one inventory item.');
      return;
    }

    const borrowedSummary = buildBorrowedSummary(form.borrowed_items, inventoryItems);
    const totalQuantity = selectedEntries.reduce((sum, entry) => sum + entry.quantity, 0);

    const payload = {
      student_name: form.student_name,
      student_number: form.student_number,
      section: form.section,
      borrowed_items: selectedEntries,
      borrowed_item_id: selectedEntries[0]?.item_id || null,
      borrowed_item: borrowedSummary,
      borrowed_quantity: totalQuantity,
      expected_return_at: buildExpectedReturnAt(form.expected_return_time),
      notes: form.notes,
    };

    const action = selectedRoom.is_occupied
      ? updateRoom.mutateAsync({ roomNo: selectedRoom.room_no, data: payload })
      : borrowRoom.mutateAsync({ roomNo: selectedRoom.room_no, data: payload });

    action.then(closeModal);
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm xl:hidden"
          onClick={onMobileClose}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 right-0 z-40 flex h-screen w-[min(88vw,320px)] shrink-0 flex-col border-l border-orange-200
          bg-gradient-to-b from-orange-100 via-orange-50 to-white text-slate-900 shadow-2xl shadow-orange-950/20
          transition-transform duration-300 dark:border-slate-800 dark:bg-gradient-to-b dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-white
          xl:static xl:z-auto xl:w-[300px] xl:translate-x-0 xl:border-l-0 xl:border-r xl:shadow-inner xl:shadow-orange-200/50
          ${mobileOpen ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        <div className="flex items-center justify-between gap-2 border-b border-orange-100 px-4 py-4 dark:border-slate-800">
          <p className="text-[11px] font-black uppercase tracking-[0.22em] text-orange-600 dark:text-orange-300">
            Room Monitor · {occupiedCount} occupied · {availableCount} available
          </p>
          {onMobileClose && (
            <button
              type="button"
              onClick={onMobileClose}
              title="Close room monitor"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-orange-200/60 hover:text-orange-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white xl:hidden"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="room-pets-panel">
          {orderedRooms.map((room) => (
            <RoomPetCard
              key={room.room_no}
              room={room}
              onBorrow={() => openBorrow(room)}
              onEdit={() => openEdit(room)}
              onReturn={() => returnRoom.mutate(room.room_no)}
            />
          ))}
        </div>
      </aside>

      {selectedRoom && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 px-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[2rem] border border-orange-100 bg-white p-6 shadow-2xl shadow-orange-950/20 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/30">
                {selectedRoom.is_occupied ? <Edit3 size={20} /> : <UserPlus size={20} />}
              </div>

              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-600 dark:text-orange-300">
                  Room {selectedRoom.room_no}
                </p>
                <h3 className="text-xl font-black text-slate-950 dark:text-white">
                  {selectedRoom.is_occupied ? 'Edit room borrower' : 'Borrow room and item'}
                </h3>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Student name
                <input
                  value={form.student_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, student_name: e.target.value }))}
                  className="form-input mt-1"
                  placeholder="e.g., Carlo Paule"
                  required
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Student number
                <input
                  value={form.student_number}
                  onChange={(e) => setForm((prev) => ({ ...prev, student_number: e.target.value }))}
                  className="form-input mt-1"
                  placeholder="e.g., 2023-00176-MN-0"
                  required
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Section
                <input
                  value={form.section}
                  onChange={(e) => setForm((prev) => ({ ...prev, section: e.target.value }))}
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

                <div className="max-h-64 space-y-3 overflow-y-auto rounded-2xl border border-orange-100 bg-orange-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                  {inventoryGroups.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-4 text-center text-xs font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-500">
                      No inventory item or serial code matched your search.
                    </div>
                  )}

                  {inventoryGroups.map((group) => (
                    <div key={group.label} className="space-y-2">
                      <p className="text-[11px] font-black uppercase tracking-wide text-orange-600 dark:text-orange-300">
                        {group.label}
                      </p>

                      {group.items.map((item) => {
                        const limit = getItemLimit(item);
                        const checked = selectedBorrowedItemIds.has(item.id);
                        const disabled = limit <= 0 && !checked;

                        return (
                          <div
                            key={item.id}
                            className="rounded-2xl border border-white bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950"
                          >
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
                                <span className="block text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                  Available: {limit}
                                </span>
                              </span>
                            </label>

                            {checked && (
                              <div className="mt-2 flex items-center justify-between gap-3 pl-7">
                                <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">
                                  Quantity
                                </span>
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

                {form.borrowed_items.length > 0 && (
                  <p className="text-[11px] font-semibold normal-case tracking-normal text-slate-400 dark:text-slate-500">
                    Selected: {buildBorrowedSummary(form.borrowed_items, inventoryItems)}
                  </p>
                )}
              </div>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Until what time?
                <input
                  type="time"
                  value={form.expected_return_time}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, expected_return_time: e.target.value }))
                  }
                  className="form-input mt-1"
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Notes
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                  className="form-input mt-1 min-h-20 resize-none"
                  placeholder="Optional notes"
                />
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 rounded-2xl border border-orange-100 bg-white px-4 py-3 font-black text-slate-600 transition hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button type="submit" className="primary-button flex-1">
                  <Sparkles size={16} />
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function RoomPetCard({
  room,
  onBorrow,
  onEdit,
  onReturn,
}: {
  room: LabRoom;
  onBorrow: () => void;
  onEdit: () => void;
  onReturn: () => void;
}) {
  const occupied = room.is_occupied;
  const deco = getRoomDecor(room.room_no);

  return (
    <div className="room-pet-item">
      <div className={`room-pet-scene ${occupied ? 'scene-lit' : 'scene-dark'}`}>
        <div className="room-inside-header compact-time-layout">
          <div className={`room-number-plain ${occupied ? 'room-number-lit' : 'room-number-dark'}`}>
            {room.room_no}
          </div>

          <div className="room-time-clock-group">
            <div className="room-time-stack">
              <span className="time-line">{formatTime(room.borrowed_at)}</span>
              <span className="time-line">
                {room.expected_return_at ? formatTime(room.expected_return_at) : '--:--'}
              </span>
            </div>

            <TimeRing room={room} />
          </div>
        </div>

        <div
          className={`scene-main-board ${
            deco.board === 'black' ? 'main-board-black' : 'main-board-white'
          }`}
        />

        {deco.computers ? (
          <div className="scene-computer-row">
            {Array.from({ length: 3 }).map((_, index) => (
              <div className="scene-computer" key={index}>
                <span className="scene-screen" />
                <span className="scene-desk" />
              </div>
            ))}
          </div>
        ) : deco.board === 'black' ? (
          <div className="scene-chair-row">
            {Array.from({ length: 3 }).map((_, index) => (
              <div className="scene-chair" key={index}>
                <span className="scene-chair-back" />
                <span className="scene-chair-seat" />
              </div>
            ))}
          </div>
        ) : null}

        {occupied && (
          <div className="pet-student-wrap">
            <div className="pet-bubble">
              <span className="block truncate font-black">{room.student_name}</span>
              <span className="block truncate text-[10px] font-semibold opacity-80">
                {room.borrowed_item}
              </span>
            </div>

            <div className="pet-student">
              <span className="pet-head" />
              <span className="pet-body" />
            </div>
          </div>
        )}

        <div className="room-inside-actions">
          {occupied ? (
            <>
              <button onClick={onEdit} className="mini-action-button">
                <Edit3 size={11} />
                Edit
              </button>

              <button onClick={onReturn} className="mini-action-button">
                <RefreshCcw size={11} />
                Return
              </button>
            </>
          ) : (
            <button onClick={onBorrow} className="mini-action-button w-full">
              <UserPlus size={11} />
              Borrow
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function TimeRing({ room }: { room: LabRoom }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const start = room.borrowed_at ? new Date(room.borrowed_at).getTime() : now;
  const end = room.expected_return_at ? new Date(room.expected_return_at).getTime() : null;

  let percent = 0;
  let label = 'Live';

  if (end && end > start) {
    percent = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
    const remaining = Math.max(0, Math.ceil((end - now) / 60000));
    label = remaining <= 0 ? 'Due' : `${remaining}m`;
  }

  return (
    <div
      className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[8px] font-black text-slate-950 dark:text-white"
      style={{
        background: `conic-gradient(rgb(249 115 22) ${percent}%, rgba(251,146,60,0.18) ${percent}% 100%)`,
      }}
      title="Room usage timer"
    >
      <div className="grid h-5 w-5 place-items-center rounded-full bg-white dark:bg-slate-900">
        {label}
      </div>
    </div>
  );
}

function getRoomDecor(roomNo: string) {
  const map: Record<string, { board: 'black' | 'white'; computers: boolean }> = {
    '300': { board: 'black', computers: false },
    '310': { board: 'black', computers: false },
    '311': { board: 'white', computers: false },
    '312': { board: 'white', computers: true },
    '313': { board: 'white', computers: true },
    '314': { board: 'white', computers: true },
    '315': { board: 'white', computers: false },
    '316': { board: 'black', computers: false },
  };

  return map[roomNo] || { board: 'white', computers: false };
}

const PH_TIME_ZONE = 'Asia/Manila';

function formatTime(value?: string | null) {
  if (!value) return '--:--';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';

  return date.toLocaleTimeString('en-PH', {
    timeZone: PH_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function toTimeInput(value?: string | null) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: PH_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

function buildExpectedReturnAt(timeValue: string) {
  if (!timeValue) return undefined;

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

function buildBorrowedSummary(items: BorrowSelection[], inventoryItems: Item[]) {
  return items
    .map((entry) => {
      const item = inventoryItems.find((inventoryItem) => inventoryItem.id === Number(entry.item_id));
      if (!item) return '';
      const quantity = Math.max(1, Number(entry.quantity || 1));
      return `${makeItemLabel(item)}${quantity > 1 ? ` x${quantity}` : ''}`;
    })
    .filter(Boolean)
    .join(', ');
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
