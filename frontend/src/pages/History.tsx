// ──────────────────────────────────────────────────────────────────────
// pages/History.tsx  —  Stock movement history
// ──────────────────────────────────────────────────────────────────────
import { History as HistoryIcon } from 'lucide-react';
import { useTransactions } from '../hooks/useInventory';

export default function History() {
  const { data: transactions = [], isLoading } = useTransactions();

  return (
    <div className="page-shell">
      <div className="soft-card overflow-hidden">
        <div className="border-b border-orange-100 bg-gradient-to-r from-orange-50 to-white p-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:p-6">
          <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900 dark:text-white">
            <HistoryIcon className="text-orange-500 dark:text-orange-300" /> Stock Movement History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Every stock-in, stock-out, return, damaged report, and adjustment you log will appear here.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[1100px] w-full text-sm">
            <thead className="bg-orange-50 text-xs uppercase text-orange-700 dark:bg-slate-800 dark:text-orange-300">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Item</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-right">Before</th>
                <th className="px-4 py-3 text-right">Change</th>
                <th className="px-4 py-3 text-right">After</th>
                <th className="px-4 py-3 text-left">Reason</th>
                <th className="px-4 py-3 text-left">Released By</th>
                <th className="px-4 py-3 text-left">Received By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
              {isLoading ? (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-400 dark:text-slate-500">Loading...</td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-400 dark:text-slate-500">No stock movement recorded yet.</td></tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="transition hover:bg-orange-50/60 dark:hover:bg-slate-800/70">
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{new Date(tx.transaction_date).toLocaleString()}</td>
                    <td className="px-4 py-3 font-bold text-slate-800 dark:text-white">{tx.item_name}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{tx.transaction_type}</td>
                    <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-200">{tx.quantity_before}</td>
                    <td className="px-4 py-3 text-right font-semibold text-orange-700 dark:text-orange-300">{tx.quantity_change}</td>
                    <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-200">{tx.quantity_after}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{tx.reason || '—'}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                      {tx.transaction_type === 'stock_out' ? tx.released_by || tx.performed_by || '—' : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                      {tx.transaction_type === 'returned' ? tx.received_by || tx.performed_by || '—' : '—'}
                    </td>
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
