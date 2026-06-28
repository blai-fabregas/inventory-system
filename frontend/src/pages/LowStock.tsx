// ──────────────────────────────────────────────────────────────────────
// pages/LowStock.tsx  —  Maintenance/attention list
// ──────────────────────────────────────────────────────────────────────
import { AlertTriangle } from 'lucide-react';
import { useLowStockItems } from '../hooks/useInventory';

export default function LowStock() {
  const { data: items = [], isLoading } = useLowStockItems();

  return (
    <div className="page-shell">
      <div className="soft-card overflow-hidden">
        <div className="border-b border-orange-100 bg-gradient-to-r from-orange-50 to-white p-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:p-6">
          <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900 dark:text-white">
            <AlertTriangle className="text-orange-500 dark:text-orange-300" /> Maintenance Alerts
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Defective, not working, untested, or low-stock items.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[980px] w-full text-sm">
            <thead className="bg-orange-50 text-xs uppercase text-orange-700 dark:bg-slate-800 dark:text-orange-300">
              <tr>
                <th className="px-4 py-3 text-left">Serial / Code</th>
                <th className="px-4 py-3 text-left">Equipment</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-left">Location</th>
                <th className="px-4 py-3 text-left">Condition</th>
                <th className="px-4 py-3 text-left">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
              {isLoading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400 dark:text-slate-500">Loading...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-emerald-600 dark:text-emerald-300">No current alerts.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="align-top transition hover:bg-orange-50/60 dark:hover:bg-slate-800/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">{item.pup_serial_no}</td>
                    <td className="px-4 py-3 font-bold text-slate-800 dark:text-white">{item.name}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{item.category_name}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-100">{item.quantity}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{item.location}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/20">
                        {item.equipment_condition}
                      </span>
                    </td>
                    <td className="max-w-[320px] px-4 py-3 text-slate-500 dark:text-slate-400">{item.remarks || item.description || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
