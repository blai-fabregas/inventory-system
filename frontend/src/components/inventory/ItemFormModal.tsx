// ──────────────────────────────────────────────────────────────────────
// components/inventory/ItemFormModal.tsx  —  Add / Edit lab item form
// ──────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useCreateItem, useUpdateItem, useCategories } from '../../hooks/useInventory';
import type { Item, ItemFormData } from '../../types/inventory';

interface Props {
  item?: Item;
  onClose: () => void;
}

const EMPTY: ItemFormData = {
  item_code: '',
  pup_serial_no: '',
  inventory_no: null,
  name: '',
  category_id: 0,
  description: '',
  quantity: 1,
  unit: 'pcs',
  low_stock_threshold: 0,
  location: 'Room 301',
  lab_room: '301',
  equipment_condition: 'WORKING',
  remarks: '',
  source_sheet: 'Manual Entry',
  status: 'active',
  created_by: '',
  updated_by: '',
};

function toFormData(item: Item): ItemFormData {
  return {
    item_code: item.item_code,
    pup_serial_no: item.pup_serial_no,
    inventory_no: item.inventory_no,
    name: item.name,
    category_id: item.category_id,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    low_stock_threshold: item.low_stock_threshold,
    location: item.location,
    lab_room: item.lab_room,
    equipment_condition: item.equipment_condition,
    remarks: item.remarks,
    source_sheet: item.source_sheet,
    status: item.status,
    created_by: item.created_by,
    updated_by: item.updated_by,
  };
}

export default function ItemFormModal({ item, onClose }: Props) {
  const isEdit = !!item;
  const [form, setForm] = useState<ItemFormData>(item ? toFormData(item) : { ...EMPTY });

  const { data: categories = [] } = useCategories();
  const createMutation = useCreateItem();
  const updateMutation = useUpdateItem();

  const isPending = createMutation.isPending || updateMutation.isPending;

  const set = <K extends keyof ItemFormData>(field: K, value: ItemFormData[K]) =>
    setForm((f) => ({ ...f, [field]: value }));

  const setSerial = (value: string) => {
    setForm((f) => ({ ...f, item_code: value, pup_serial_no: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedCondition = form.equipment_condition.toLowerCase();
    const payload: ItemFormData = {
      ...form,
      item_code: form.item_code || form.pup_serial_no,
      pup_serial_no: form.pup_serial_no || form.item_code,
      location: form.location || (form.lab_room ? `Room ${form.lab_room}` : ''),
      status: normalizedCondition.includes('defective') || normalizedCondition.includes('not working')
        ? 'damaged'
        : form.status,
    };

    if (isEdit && item) {
      await updateMutation.mutateAsync({ id: item.id, data: payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-orange-100 bg-white shadow-2xl shadow-orange-200/60 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30">
        <div className="flex items-center justify-between border-b border-orange-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              {isEdit ? 'Edit Lab Item' : 'Add New Lab Item'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Use the same fields from your laboratory inventory sheet.</p>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-slate-800 dark:hover:text-orange-300">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="PUP / Serial No. *">
              <input required value={form.pup_serial_no}
                onChange={(e) => setSerial(e.target.value)}
                className={inputCls} placeholder="e.g. LPTP-2024-01" />
            </Field>
            <Field label="Inventory No.">
              <input value={form.inventory_no ?? ''}
                onChange={(e) => set('inventory_no', e.target.value || null)}
                className={inputCls} placeholder="Excel row no." />
            </Field>
            <Field label="Category">
              <select value={form.category_id}
                onChange={(e) => set('category_id', Number(e.target.value))}
                className={inputCls}>
                <option value={0}>— None —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>

          <Field label="Description of Equipment *">
            <input required value={form.name}
              onChange={(e) => set('name', e.target.value)}
              className={inputCls} placeholder="e.g. Analog Oscilloscope" />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Quantity">
              <input type="number" min={0} value={form.quantity}
                onChange={(e) => set('quantity', Number(e.target.value))}
                className={inputCls} />
            </Field>
            <Field label="Unit">
              <input value={form.unit}
                onChange={(e) => set('unit', e.target.value)}
                className={inputCls} placeholder="pcs" />
            </Field>
            <Field label="Condition">
              <select value={form.equipment_condition}
                onChange={(e) => set('equipment_condition', e.target.value)}
                className={inputCls}>
                <option value="WORKING">WORKING</option>
                <option value="DEFECTIVE">DEFECTIVE</option>
                <option value="UNTESTED">UNTESTED</option>
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="Working">Working</option>
                <option value="Not Working">Not Working</option>
                <option value="For Checking">For Checking</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Lab Room">
              <input value={form.lab_room}
                onChange={(e) => {
                  set('lab_room', e.target.value);
                  set('location', e.target.value ? `Room ${e.target.value}` : '');
                }}
                className={inputCls} placeholder="301" />
            </Field>
            <Field label="Location">
              <input value={form.location}
                onChange={(e) => set('location', e.target.value)}
                className={inputCls} placeholder="e.g. Room 301 / Storage" />
            </Field>
          </div>

          <Field label="Remarks">
            <textarea value={form.remarks}
              onChange={(e) => {
                set('remarks', e.target.value);
                set('description', e.target.value);
              }}
              rows={3} className={`${inputCls} resize-none`} placeholder="Example: bad battery, password locked, missing cable..." />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Source Sheet">
              <input value={form.source_sheet}
                onChange={(e) => set('source_sheet', e.target.value)}
                className={inputCls} placeholder="Manual Entry" />
            </Field>
            <Field label="Record Status">
              <select value={form.status}
                onChange={(e) => set('status', e.target.value as ItemFormData['status'])}
                className={inputCls}>
                <option value="active">Active</option>
                <option value="damaged">Damaged / Not Working</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="secondary-button">
              Cancel
            </button>
            <button type="submit" disabled={isPending} className="primary-button px-5">
              {isPending ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Item')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const inputCls = 'form-input rounded-xl py-2.5';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</label>
      {children}
    </div>
  );
}
