// ──────────────────────────────────────────────────────────────────────
// components/inventory/StockMoveModal.tsx
// Log a stock movement (in, out, adjustment, damaged, returned)
// ──────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { X, ArrowUp, ArrowDown } from 'lucide-react';
import { useLogTransaction } from '../../hooks/useInventory';
import type { Item, TransactionType } from '../../types/inventory';

interface Props {
  item: Item;
  onClose: () => void;
}

export default function StockMoveModal({ item, onClose }: Props) {
  const [type, setType] = useState<TransactionType>('stock_in');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');
  const [refNo, setRefNo] = useState('');

  const mutation = useLogTransaction();

  const projected = type === 'stock_in' || type === 'returned'
    ? item.quantity + qty
    : type === 'adjustment'
      ? qty
      : item.quantity - qty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (projected < 0) {
      alert('Quantity cannot go below 0.');
      return;
    }
    await mutation.mutateAsync({
      item_id: item.id,
      transaction_type: type,
      quantity_change: qty,
      reason,
      reference_no: refNo,
    });
    onClose();
  };

  const transactionTypes: { value: TransactionType; label: string }[] = [
    { value: 'stock_in', label: 'Stock In (+)' },
    { value: 'stock_out', label: 'Stock Out (−)' },
    { value: 'returned', label: 'Returned (+)' },
    { value: 'damaged', label: 'Damaged (−)' },
    { value: 'adjustment', label: 'Adjustment' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[2rem] border border-orange-100 bg-white shadow-2xl shadow-orange-200/60 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30">
        <div className="flex items-center justify-between border-b border-orange-100 p-5 dark:border-slate-800">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">Stock Movement</h2>
          <button onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-slate-800 dark:hover:text-orange-300">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-2xl border border-orange-100 bg-orange-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-800">
            <p className="font-bold text-slate-800 dark:text-white">{item.name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.item_code} · Current stock: <strong>{item.quantity} {item.unit}</strong></p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Movement Type</label>
            <div className="grid grid-cols-2 gap-2">
              {transactionTypes.map((t) => (
                <button key={t.value} type="button"
                  onClick={() => setType(t.value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    type === t.value
                      ? 'border-orange-500 bg-orange-500 text-white shadow-lg shadow-orange-200 dark:shadow-orange-950/20'
                      : 'border-orange-100 bg-white text-slate-600 hover:bg-orange-50 hover:text-orange-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <Field label="Quantity">
            <input type="number" min={1} required value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
              className="form-input rounded-xl py-2.5" />
          </Field>

          <div className={`flex items-center gap-2 rounded-2xl p-3 text-sm ${
            projected < 0
              ? 'bg-red-50 text-red-600 dark:bg-red-400/10 dark:text-red-300'
              : 'bg-orange-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}>
            {projected >= item.quantity ? <ArrowUp size={14} className="text-emerald-500" /> : <ArrowDown size={14} className="text-orange-500" />}
            Projected stock: <strong>{projected} {item.unit}</strong>
          </div>

          <Field label="Reason">
            <input value={reason} onChange={(e) => setReason(e.target.value)}
              className="form-input rounded-xl py-2.5"
              placeholder="e.g. Issued to faculty, restocking, room transfer..." />
          </Field>

          <Field label="Reference No.">
            <input value={refNo} onChange={(e) => setRefNo(e.target.value)}
              className="form-input rounded-xl py-2.5"
              placeholder="Request slip #" />
          </Field>

          <div className="rounded-2xl border border-orange-100 bg-orange-50 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Assistant will be recorded automatically using the currently logged-in account.
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="secondary-button">
              Cancel
            </button>
            <button type="submit" disabled={mutation.isPending || projected < 0} className="primary-button px-5">
              {mutation.isPending ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</label>
      {children}
    </div>
  );
}
