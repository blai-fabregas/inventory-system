// ──────────────────────────────────────────────────────────────────────
// pages/Items.tsx — Categorized accordion inventory
// Categories → item groups → serial/spec rows.
// ──────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Archive,
  ArrowUpDown,
  Filter,
  Boxes,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Package,
  Hash,
  MapPin,
  ClipboardList,
} from 'lucide-react';
import { useItems, useCategories, useArchiveItem, useRooms } from '../hooks/useInventory';
import type { ItemFilters, Item } from '../types/inventory';
import ItemFormModal from '../components/inventory/ItemFormModal';
import StockMoveModal from '../components/inventory/StockMoveModal';

type ItemGroup = {
  key: string;
  name: string;
  categoryName: string;
  categoryId: number;
  items: Item[];
  availableQty: number;
  borrowedQty: number;
  totalQty: number;
  defectiveCount: number;
};

type CategoryGroup = {
  key: string;
  id: number;
  name: string;
  groups: ItemGroup[];
  availableQty: number;
  borrowedQty: number;
  totalQty: number;
  defectiveCount: number;
};

export default function Items() {
  const [filters, setFilters] = useState<ItemFilters>({ status: 'active' });
  const [selected, setSelected] = useState<Item | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showMove, setShowMove] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const { data: items = [], isLoading } = useItems(filters);
  const { data: categories = [] } = useCategories();
  const { data: rooms = [] } = useRooms();
  const archiveMutation = useArchiveItem();

  const borrowedByItemId = useMemo(() => {
    const map = new Map<number, number>();

    rooms.forEach((room) => {
      if (!room.is_occupied) return;

      if (Array.isArray(room.borrowed_items) && room.borrowed_items.length) {
        room.borrowed_items.forEach((entry) => {
          const itemId = Number(entry.item_id || 0);
          if (!itemId) return;
          const qty = Math.max(1, Number(entry.quantity || 1));
          map.set(itemId, (map.get(itemId) || 0) + qty);
        });
        return;
      }

      if (!room.borrowed_item_id) return;
      const qty = Math.max(1, Number(room.borrowed_quantity || 1));
      map.set(room.borrowed_item_id, (map.get(room.borrowed_item_id) || 0) + qty);
    });

    return map;
  }, [rooms]);

  const categoryGroups = useMemo(() => {
    const categoryMap = new Map<string, CategoryGroup>();

    items.forEach((item) => {
      const categoryId = item.category_id || 0;
      const categoryName = item.category_name || 'Uncategorized';
      const categoryKey = `${categoryId}-${categoryName}`;
      const borrowedQty = borrowedByItemId.get(item.id) || 0;
      const availableQty = Number(item.quantity || 0);
      const totalQty = availableQty + borrowedQty;
      const defective = isDefective(item) ? 1 : 0;

      if (!categoryMap.has(categoryKey)) {
        categoryMap.set(categoryKey, {
          key: categoryKey,
          id: categoryId,
          name: categoryName,
          groups: [],
          availableQty: 0,
          borrowedQty: 0,
          totalQty: 0,
          defectiveCount: 0,
        });
      }

      const category = categoryMap.get(categoryKey)!;
      const normalizedName = normalizeGroupName(item.name);
      let group = category.groups.find((entry) => entry.key === `${categoryKey}-${normalizedName}`);

      if (!group) {
        group = {
          key: `${categoryKey}-${normalizedName}`,
          name: item.name || 'Unnamed Item',
          categoryName,
          categoryId,
          items: [],
          availableQty: 0,
          borrowedQty: 0,
          totalQty: 0,
          defectiveCount: 0,
        };
        category.groups.push(group);
      }

      group.items.push(item);
      group.availableQty += availableQty;
      group.borrowedQty += borrowedQty;
      group.totalQty += totalQty;
      group.defectiveCount += defective;

      category.availableQty += availableQty;
      category.borrowedQty += borrowedQty;
      category.totalQty += totalQty;
      category.defectiveCount += defective;
    });

    return Array.from(categoryMap.values())
      .map((category) => ({
        ...category,
        groups: category.groups.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [items, borrowedByItemId]);

  const summary = useMemo(() => {
    const itemGroupCount = categoryGroups.reduce((acc, category) => acc + category.groups.length, 0);
    const availableQty = categoryGroups.reduce((acc, category) => acc + category.availableQty, 0);
    const borrowedQty = categoryGroups.reduce((acc, category) => acc + category.borrowedQty, 0);
    const defects = categoryGroups.reduce((acc, category) => acc + category.defectiveCount, 0);
    return { itemGroupCount, availableQty, borrowedQty, defects };
  }, [categoryGroups]);

  function toggleCategory(key: string) {
    setExpandedCategories((prev) => toggleSet(prev, key));
  }

  function toggleItem(key: string) {
    setExpandedItems((prev) => toggleSet(prev, key));
  }

  function expandCategoryAndFirstItem(category: CategoryGroup) {
    setExpandedCategories((prev) => new Set(prev).add(category.key));
    if (category.groups[0]) {
      setExpandedItems((prev) => new Set(prev).add(category.groups[0].key));
    }
  }

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) =>
    setFilters((f) => ({ ...f, search: e.target.value || undefined }));

  const handleArchive = (item: Item) => {
    if (window.confirm(`Archive "${item.name}"?`)) archiveMutation.mutate(item.id);
  };

  const openAdd = () => {
    setSelected(null);
    setShowForm(true);
  };

  const openEdit = (item: Item) => {
    setSelected(item);
    setShowForm(true);
  };

  const openMove = (item: Item) => {
    setSelected(item);
    setShowMove(true);
  };

  return (
    <div className="page-shell">
      <section className="soft-card overflow-hidden">
        <div className="relative bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 p-6 text-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 sm:p-7">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(255,255,255,0.24),_transparent_32%)] dark:bg-[radial-gradient(circle_at_top_right,_rgba(249,115,22,0.22),_transparent_32%)]" />
          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-orange-50 dark:text-orange-200">Inventory Records</p>
              <h1 className="mt-2 text-3xl font-black tracking-tight">Laboratory Inventory</h1>
              <p className="mt-2 max-w-2xl text-sm text-orange-50 dark:text-slate-300">
                Items are grouped by category first, then by equipment name. Open an item group to view its serial numbers and specifications.
              </p>
            </div>
            <button onClick={openAdd} className="primary-button bg-white text-orange-700 shadow-black/10 hover:bg-orange-50 dark:bg-orange-500 dark:text-white dark:hover:bg-orange-600">
              <Plus size={17} /> Add New Item
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-b border-orange-100 p-4 dark:border-slate-800 sm:grid-cols-4 sm:p-5">
          <MiniStat icon={<Boxes size={18} />} label="Item Groups" value={summary.itemGroupCount.toLocaleString()} />
          <MiniStat icon={<Package size={18} />} label="Available" value={summary.availableQty.toLocaleString()} />
          <MiniStat icon={<ArrowUpDown size={18} />} label="Borrowed" value={summary.borrowedQty.toLocaleString()} />
          <MiniStat icon={<AlertTriangle size={18} />} label="Defects" value={summary.defects.toLocaleString()} warning />
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-400 dark:text-orange-300" />
              <input
                type="text"
                placeholder="Search category, item name, serial number, room, condition, remarks..."
                className="form-input pl-11"
                onChange={handleSearch}
              />
            </div>

            <label className="relative">
              <Filter size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-400 dark:text-orange-300" />
              <select
                className="form-input min-w-[230px] pl-10"
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value ? Number(e.target.value) : undefined }))}
              >
                <option value="">All Categories</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>

            <select
              className="form-input min-w-[200px]"
              value={filters.status ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, status: (e.target.value || undefined) as ItemFilters['status'] }))}
            >
              <option value="active">Active</option>
              <option value="damaged">Damaged / Not Working</option>
              <option value="archived">Archived</option>
              <option value="">All Status</option>
            </select>
          </div>

          <CategorizedInventory
            categories={categoryGroups}
            isLoading={isLoading}
            expandedCategories={expandedCategories}
            expandedItems={expandedItems}
            onToggleCategory={toggleCategory}
            onToggleItem={toggleItem}
            onOpenFirst={expandCategoryAndFirstItem}
            onMove={openMove}
            onEdit={openEdit}
            onArchive={handleArchive}
            borrowedByItemId={borrowedByItemId}
          />
        </div>
      </section>

      {showForm && (
        <ItemFormModal
          item={selected ?? undefined}
          onClose={() => setShowForm(false)}
        />
      )}
      {showMove && selected && (
        <StockMoveModal
          item={selected}
          onClose={() => setShowMove(false)}
        />
      )}
    </div>
  );
}

function CategorizedInventory({
  categories,
  isLoading,
  expandedCategories,
  expandedItems,
  onToggleCategory,
  onToggleItem,
  onOpenFirst,
  onMove,
  onEdit,
  onArchive,
  borrowedByItemId,
}: {
  categories: CategoryGroup[];
  isLoading: boolean;
  expandedCategories: Set<string>;
  expandedItems: Set<string>;
  onToggleCategory: (key: string) => void;
  onToggleItem: (key: string) => void;
  onOpenFirst: (category: CategoryGroup) => void;
  onMove: (item: Item) => void;
  onEdit: (item: Item) => void;
  onArchive: (item: Item) => void;
  borrowedByItemId: Map<number, number>;
}) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((key) => (
          <div key={key} className="h-24 animate-pulse rounded-3xl bg-orange-50 dark:bg-slate-800" />
        ))}
      </div>
    );
  }

  if (categories.length === 0) {
    return <div className="rounded-3xl border border-dashed border-orange-200 p-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">No items found. Try another search or filter.</div>;
  }

  return (
    <div className="space-y-3">
      {categories.map((category) => {
        const categoryOpen = expandedCategories.has(category.key);

        return (
          <section key={category.key} className="overflow-hidden rounded-3xl border border-orange-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onToggleCategory(category.key)}
              onDoubleClick={() => onOpenFirst(category)}
              className="flex w-full items-center justify-between gap-4 bg-orange-50/80 px-5 py-4 text-left transition hover:bg-orange-100 dark:bg-slate-800/80 dark:hover:bg-slate-800"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/20">
                  {categoryOpen ? <ChevronDown size={19} /> : <ChevronRight size={19} />}
                </span>

                <div className="min-w-0">
                  <h2 className="truncate text-lg font-black text-slate-950 dark:text-white">{category.name}</h2>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {category.groups.length} item group{category.groups.length === 1 ? '' : 's'} · {category.borrowedQty} borrowed
                  </p>
                </div>
              </div>

              <AvailabilityPill available={category.availableQty} total={category.totalQty} />
            </button>

            {categoryOpen && (
              <div className="space-y-3 p-4">
                {category.groups.map((group) => {
                  const itemOpen = expandedItems.has(group.key);
                  return (
                    <article key={group.key} className="overflow-hidden rounded-3xl border border-orange-100 bg-white dark:border-slate-800 dark:bg-slate-950">
                      <button
                        type="button"
                        onClick={() => onToggleItem(group.key)}
                        className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition hover:bg-orange-50 dark:hover:bg-slate-900"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-orange-100 text-orange-700 dark:bg-orange-400/10 dark:text-orange-300">
                            {itemOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                          </span>

                          <div className="min-w-0">
                            <h3 className="truncate font-black text-slate-950 dark:text-white">{group.name}</h3>
                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {group.items.length} serial/spec record{group.items.length === 1 ? '' : 's'}
                              {group.defectiveCount > 0 ? ` · ${group.defectiveCount} defect${group.defectiveCount === 1 ? '' : 's'}` : ''}
                            </p>
                          </div>
                        </div>

                        <AvailabilityPill available={group.availableQty} total={group.totalQty} />
                      </button>

                      {itemOpen && (
                        <div className="divide-y divide-orange-100 border-t border-orange-100 dark:divide-slate-800 dark:border-slate-800">
                          {group.items.map((item) => (
                            <SerialRow
                              key={item.id}
                              item={item}
                              borrowedQty={borrowedByItemId.get(item.id) || 0}
                              onMove={() => onMove(item)}
                              onEdit={() => onEdit(item)}
                              onArchive={() => onArchive(item)}
                            />
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function SerialRow({
  item,
  borrowedQty,
  onMove,
  onEdit,
  onArchive,
}: {
  item: Item;
  borrowedQty: number;
  onMove: () => void;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const available = Number(item.quantity || 0);
  const total = available + borrowedQty;

  return (
    <div className="grid gap-3 px-4 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-black text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Hash size={13} /> {item.pup_serial_no || item.item_code || 'No serial'}
          </span>

          {item.inventory_no !== null && item.inventory_no !== undefined && (
            <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 dark:bg-orange-400/10 dark:text-orange-300">
              Inventory No. {item.inventory_no}
            </span>
          )}

          <ConditionBadge condition={item.equipment_condition} status={item.status} />
          <AvailabilityPill available={available} total={total} small />
        </div>

        <div className="grid gap-2 text-xs text-slate-500 dark:text-slate-400 md:grid-cols-3">
          <SpecItem icon={<MapPin size={14} />} label="Location" value={item.location || item.lab_room || '—'} />
          <SpecItem icon={<ClipboardList size={14} />} label="Specs / Description" value={item.description || item.remarks || '—'} />
          <SpecItem icon={<Package size={14} />} label="Source" value={item.source_sheet || 'Manual Entry'} />
        </div>
      </div>

      <div className="flex items-center justify-end gap-1">
        <ActionBtn title="Stock Move" onClick={onMove}><ArrowUpDown size={15} /></ActionBtn>
        <ActionBtn title="Edit" onClick={onEdit}><Edit2 size={15} /></ActionBtn>
        <ActionBtn title="Archive" onClick={onArchive} danger><Archive size={15} /></ActionBtn>
      </div>
    </div>
  );
}

function SpecItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-orange-50/70 p-3 dark:bg-slate-900">
      <p className="mb-1 flex items-center gap-1 font-black uppercase tracking-wide text-orange-700 dark:text-orange-300">
        {icon} {label}
      </p>
      <p className="line-clamp-2 font-semibold text-slate-600 dark:text-slate-300">{value}</p>
    </div>
  );
}

function MiniStat({ icon, label, value, warning = false }: { icon: React.ReactNode; label: string; value: string; warning?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-orange-100 bg-orange-50 p-4 dark:border-slate-800 dark:bg-slate-800/70">
      <div className={`grid h-10 w-10 place-items-center rounded-xl ${warning ? 'bg-red-100 text-red-700 dark:bg-red-400/10 dark:text-red-300' : 'bg-orange-100 text-orange-700 dark:bg-orange-400/10 dark:text-orange-300'}`}>{icon}</div>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-xl font-black text-slate-950 dark:text-white">{value}</p>
      </div>
    </div>
  );
}

function AvailabilityPill({ available, total, small = false }: { available: number; total: number; small?: boolean }) {
  const safeTotal = Math.max(total, available);
  const borrowed = Math.max(0, safeTotal - available);
  const isLow = safeTotal > 0 && available === 0;

  return (
    <span className={`shrink-0 rounded-2xl px-3 py-1 text-center font-black ring-1 ${small ? 'text-[11px]' : 'text-sm'} ${
      isLow
        ? 'bg-red-50 text-red-700 ring-red-100 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20'
        : 'bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20'
    }`}>
      {available}/{safeTotal || 0} available
      {borrowed > 0 && <span className="ml-1 opacity-75">· {borrowed} borrowed</span>}
    </span>
  );
}

function ConditionBadge({ condition, status }: { condition: string; status: string }) {
  const normalized = condition.toLowerCase();
  const isBad = status === 'damaged' || normalized.includes('defective') || normalized.includes('not working');
  const isWarning = normalized.includes('untested') || normalized.includes('bad');
  const styles = isBad
    ? 'bg-red-100 text-red-700 ring-red-200 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20'
    : isWarning
      ? 'bg-amber-100 text-amber-700 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20'
      : 'bg-emerald-100 text-emerald-700 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20';

  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ${styles}`}>
      {condition || 'Unspecified'}
    </span>
  );
}

function ActionBtn({ children, onClick, title, danger = false }: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`grid h-9 w-9 place-items-center rounded-xl transition-colors ${
        danger
          ? 'text-slate-400 hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-400/10 dark:hover:text-red-300'
          : 'text-slate-400 hover:bg-orange-50 hover:text-orange-700 dark:text-slate-500 dark:hover:bg-orange-400/10 dark:hover:text-orange-300'
      }`}
    >
      {children}
    </button>
  );
}

function normalizeGroupName(value: string) {
  return String(value || 'Unnamed Item').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isDefective(item: Item) {
  const text = `${item.status} ${item.equipment_condition} ${item.remarks}`.toLowerCase();
  return text.includes('damaged') || text.includes('defective') || text.includes('not working') || text.includes('bad');
}

function toggleSet(prev: Set<string>, key: string) {
  const next = new Set(prev);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}
