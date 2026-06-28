import { FormEvent, useState } from 'react';
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Gavel,
  Plus,
  ShieldAlert,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  useArchivePenalty,
  useCreatePenalty,
  usePenalties,
  useSettlePenalty,
  useUpdatePenalty,
} from '../hooks/useInventory';
import type { PenaltyRecord } from '../types/inventory';

const emptyForm = {
  section: '',
  warning_count: 1,
  penalty: '',
};

type PenaltyFormState = typeof emptyForm;

function formatDate(value?: string | null) {
  if (!value) return '—';

  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export default function Penalties() {
  const { user } = useAuth();
  const { data: penalties = [], isLoading } = usePenalties();
  const createPenalty = useCreatePenalty();
  const updatePenalty = useUpdatePenalty();
  const settlePenalty = useSettlePenalty();
  const archivePenalty = useArchivePenalty();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPenalty, setEditingPenalty] = useState<PenaltyRecord | null>(null);
  const [form, setForm] = useState<PenaltyFormState>(emptyForm);

  const canManagePenalty = user?.role === 'Administrator';

  const activePenalties = penalties.filter((penalty) => penalty.status !== 'archived');

  const closeModal = () => {
    if (createPenalty.isPending || updatePenalty.isPending) return;
    setModalOpen(false);
    setEditingPenalty(null);
    setForm(emptyForm);
  };

  const openCreateModal = () => {
    setEditingPenalty(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (penalty: PenaltyRecord) => {
    setEditingPenalty(penalty);
    setForm({
      section: penalty.section,
      warning_count: penalty.warning_count,
      penalty: penalty.penalty,
    });
    setModalOpen(true);
  };

  const submitPenalty = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const payload = {
      section: form.section.trim(),
      warning_count: Number(form.warning_count),
      penalty: form.penalty.trim(),
    };

    if (editingPenalty) {
      await updatePenalty.mutateAsync({ id: editingPenalty.id, payload });
    } else {
      await createPenalty.mutateAsync(payload);
    }

    closeModal();
  };

  async function handleSettle(entry: PenaltyRecord) {
    if (entry.status === 'settled') return;
    await settlePenalty.mutateAsync(entry.id);
  }

  async function handleArchive(entry: PenaltyRecord) {
    const confirmed = window.confirm(`Archive penalty record for ${entry.section}?`);
    if (!confirmed) return;
    await archivePenalty.mutateAsync(entry.id);
  }

  return (
    <div className="page-shell">
      <div className="soft-card overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-orange-100 bg-gradient-to-r from-orange-50 to-white p-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900 dark:text-white">
              <Gavel className="text-orange-500 dark:text-orange-300" /> Penalties
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Record, edit, settle, and archive section warnings and laboratory penalties.
            </p>
          </div>

          {canManagePenalty ? (
            <button className="primary-button" onClick={openCreateModal}>
              <Plus size={18} /> Add Penalty
            </button>
          ) : (
            <div className="rounded-2xl border border-orange-100 bg-white px-4 py-2 text-xs font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              View-only access
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6">
          {isLoading ? (
            <div className="rounded-3xl border border-dashed border-orange-200 p-10 text-center text-slate-400 dark:border-slate-700 dark:text-slate-500">
              Loading penalties...
            </div>
          ) : activePenalties.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-orange-200 bg-orange-50/60 p-10 text-center dark:border-slate-700 dark:bg-slate-950/60">
              <ShieldAlert className="mx-auto text-orange-400" size={34} />
              <h2 className="mt-3 text-lg font-black text-slate-800 dark:text-white">No active penalty records</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Added penalties will appear here as cards.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {activePenalties.map((entry) => (
                <article
                  key={entry.id}
                  className="relative overflow-hidden rounded-3xl border border-orange-100 bg-white p-5 shadow-sm shadow-orange-100/80 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-orange-100 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20"
                >
                  <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-orange-100/70 dark:bg-orange-400/10" />

                  <div className="relative flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-600 dark:text-orange-300">
                        Section
                      </p>
                      <h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">
                        {entry.section}
                      </h2>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span className="rounded-2xl bg-orange-100 px-3 py-1.5 text-xs font-black text-orange-700 ring-1 ring-orange-200 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/20">
                        Warning #{entry.warning_count}
                      </span>
                      <StatusBadge status={entry.status} />
                    </div>
                  </div>

                  <div className="relative mt-5 rounded-2xl border border-orange-100 bg-orange-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
                    <p className="text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Penalty
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm font-semibold leading-relaxed text-slate-800 dark:text-slate-100">
                      {entry.penalty}
                    </p>
                  </div>

                  <div className="relative mt-4 grid gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <UserRound size={14} className="text-orange-500" />
                      <span>
                        Added by <b className="text-slate-700 dark:text-slate-200">{entry.created_by_name || 'Lab Administrator'}</b>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CalendarClock size={14} className="text-orange-500" />
                      <span>{formatDate(entry.created_at)}</span>
                    </div>
                    {entry.status === 'settled' && (
                      <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-300">
                        <CheckCircle2 size={14} />
                        <span>
                          Settled by <b>{entry.settled_by_name || 'Lab Administrator'}</b> · {formatDate(entry.settled_at)}
                        </span>
                      </div>
                    )}
                  </div>

                  {canManagePenalty && (
                    <div className="relative mt-5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSettle(entry)}
                        disabled={entry.status === 'settled' || settlePenalty.isPending}
                        className="mini-penalty-button bg-emerald-50 text-emerald-700 ring-emerald-100 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20"
                      >
                        <CheckCircle2 size={14} /> Settle
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        className="mini-penalty-button bg-orange-50 text-orange-700 ring-orange-100 hover:bg-orange-100 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/20"
                      >
                        <Edit3 size={14} /> Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleArchive(entry)}
                        className="mini-penalty-button bg-slate-100 text-slate-700 ring-slate-200 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
                      >
                        <Archive size={14} /> Archive
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitPenalty}
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-orange-100 bg-white shadow-2xl shadow-orange-950/20 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-orange-100 bg-gradient-to-r from-orange-50 to-white p-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950">
              <div>
                <h2 className="text-xl font-black text-slate-950 dark:text-white">
                  {editingPenalty ? 'Edit Penalty Record' : 'Add Penalty Record'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Fill out the section, warning number, and penalty.</p>
              </div>
              <button type="button" onClick={closeModal} className="secondary-button !h-10 !w-10 !rounded-2xl !p-0">
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-4 p-5">
              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Section
                <input
                  value={form.section}
                  onChange={(event) => setForm((prev) => ({ ...prev, section: event.target.value }))}
                  className="form-input mt-1"
                  placeholder="e.g., BSCpE 3-6"
                  required
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Warning number
                <input
                  type="number"
                  min={1}
                  value={form.warning_count}
                  onChange={(event) => setForm((prev) => ({ ...prev, warning_count: Number(event.target.value) }))}
                  className="form-input mt-1"
                  required
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Penalty
                <textarea
                  value={form.penalty}
                  onChange={(event) => setForm((prev) => ({ ...prev, penalty: event.target.value }))}
                  className="form-input mt-1 min-h-32 resize-none"
                  placeholder="e.g., The section must replace damaged HDMI cable before next laboratory use."
                  required
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 border-t border-orange-100 bg-orange-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60">
              <button type="button" onClick={closeModal} className="secondary-button">
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={createPenalty.isPending || updatePenalty.isPending}>
                {createPenalty.isPending || updatePenalty.isPending ? 'Saving...' : editingPenalty ? 'Update Penalty' : 'Save Penalty'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: PenaltyRecord['status'] }) {
  if (status === 'settled') {
    return (
      <span className="rounded-2xl bg-emerald-50 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20">
        Settled
      </span>
    );
  }

  return (
    <span className="rounded-2xl bg-red-50 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-red-700 ring-1 ring-red-100 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
      Active
    </span>
  );
}
