import { FormEvent, useMemo, useState } from 'react';
import { DoorOpen, Lightbulb, RefreshCcw, School, Sparkles, UserPlus } from 'lucide-react';
import { useBorrowRoom, useReturnRoom, useRooms } from '../../hooks/useInventory';
import type { LabRoom } from '../../types/inventory';

export default function RoomBorrowingPanel() {
  const { data: rooms = [], isLoading } = useRooms();
  const borrowRoom = useBorrowRoom();
  const returnRoom = useReturnRoom();

  const availableRooms = useMemo(() => rooms.filter((room) => !room.is_occupied), [rooms]);
  const occupiedRooms = rooms.filter((room) => room.is_occupied).length;

  const [roomNo, setRoomNo] = useState('310');
  const [studentName, setStudentName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [section, setSection] = useState('');
  const [borrowedItem, setBorrowedItem] = useState('');

  const selectedRoom = availableRooms.find((room) => room.room_no === roomNo) || availableRooms[0];

  function handleBorrow(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const room = selectedRoom?.room_no || roomNo;

    borrowRoom.mutate(
      {
        roomNo: room,
        data: {
          student_name: studentName,
          student_number: studentNumber,
          section: section,
          borrowed_item: borrowedItem,
        },
      },
      {
        onSuccess: () => {
          setStudentName('');
          setStudentNumber('');
          setSection('');
          setBorrowedItem('');
        },
      },
    );
  }

  return (
    <section className="soft-card overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-orange-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.22em] text-orange-600 dark:text-orange-300">
            <School size={16} />
            Room Borrowing Monitor
          </p>

          <h2 className="section-title mt-2 text-2xl font-black">
            Animated classroom board
          </h2>

          <p className="muted-text mt-1 text-sm">
            Rooms 310–316 light up when occupied. Returned rooms become empty and dark again.
          </p>
        </div>

        <div className="rounded-2xl border border-orange-100 bg-orange-50 px-4 py-3 text-sm font-bold text-orange-700 dark:border-orange-400/20 dark:bg-orange-400/10 dark:text-orange-200">
          {occupiedRooms} occupied · {Math.max(0, rooms.length - occupiedRooms)} available
        </div>
      </div>

      <div className="grid gap-6 p-5 dark:bg-slate-950/20 sm:p-6 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="rounded-[2rem] border border-orange-100 bg-gradient-to-b from-orange-50 to-white p-4 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:p-5">
          <div className="classroom-stage">
            {isLoading ? (
              <div className="col-span-full grid min-h-80 place-items-center rounded-3xl border border-dashed border-orange-200 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Loading classroom board...
              </div>
            ) : (
              rooms.map((room) => (
                <ClassroomCard
                  key={room.room_no}
                  room={room}
                  onReturn={() => returnRoom.mutate(room.room_no)}
                  returning={returnRoom.isPending}
                />
              ))
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-[1.75rem] border border-orange-100 bg-white p-5 shadow-sm shadow-orange-100 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20">
            <div className="mb-4 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/20">
                <UserPlus size={20} />
              </div>

              <div>
                <h3 className="section-title font-black">Borrow a room</h3>
                <p className="muted-text text-xs">Input student and borrowed item/purpose.</p>
              </div>
            </div>

            <form onSubmit={handleBorrow} className="space-y-3">
              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Available room
                <select
                  value={selectedRoom?.room_no || roomNo}
                  onChange={(e) => setRoomNo(e.target.value)}
                  className="form-input mt-1"
                  disabled={availableRooms.length === 0}
                >
                  {availableRooms.length === 0 ? (
                    <option>No available rooms</option>
                  ) : (
                    availableRooms.map((room) => (
                      <option key={room.room_no} value={room.room_no}>
                        Room {room.room_no}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Student name
                <input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="form-input mt-1"
                  placeholder="e.g., Carlo Paule"
                  disabled={availableRooms.length === 0}
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Student number
                <input
                  value={studentNumber}
                  onChange={(e) => setStudentNumber(e.target.value)}
                  className="form-input mt-1"
                  placeholder="e.g., 2023-00176-MN-0"
                  disabled={availableRooms.length === 0}
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Section
                <input
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="form-input mt-1"
                  placeholder="e.g., BSCpE 3-6"
                  disabled={availableRooms.length === 0}
                />
              </label>

              <label className="block text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Borrowed item / purpose
                <input
                  value={borrowedItem}
                  onChange={(e) => setBorrowedItem(e.target.value)}
                  className="form-input mt-1"
                  placeholder="e.g., Projector / Programming class"
                  disabled={availableRooms.length === 0}
                />
              </label>

              <button
                type="submit"
                className="primary-button w-full"
                disabled={availableRooms.length === 0 || borrowRoom.isPending}
              >
                <Sparkles size={16} />
                Save Room Borrowing
              </button>
            </form>
          </div>

          <div className="rounded-[1.75rem] border border-orange-100 bg-orange-50 p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <p className="font-black text-slate-950 dark:text-white">How it works</p>
            <p className="mt-2">
              A bright room means someone is using it. A dark room means it is empty. Click{' '}
              <span className="font-bold text-orange-700 dark:text-orange-300">Return</span>{' '}
              to clear the room.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

function ClassroomCard({
  room,
  onReturn,
  returning,
}: {
  room: LabRoom;
  onReturn: () => void;
  returning: boolean;
}) {
  const occupied = Boolean(room.is_occupied);

  return (
    <div className={`classroom-card ${occupied ? 'room-lit' : 'room-dark'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.18em] opacity-75">
            Room
          </p>
          <h3 className="text-2xl font-black">{room.room_no}</h3>
        </div>

        <div
          className={`grid h-9 w-9 place-items-center rounded-2xl ${
            occupied ? 'bg-amber-100 text-amber-700' : 'bg-slate-800 text-slate-400'
          }`}
        >
          {occupied ? <Lightbulb size={18} /> : <DoorOpen size={18} />}
        </div>
      </div>

      <div className="classroom-window">
        <div className="classroom-board" />
        <div className="classroom-floor" />

        {occupied ? (
          <div className="student-wrap">
            <div className="speech-bubble">
              <span className="block truncate font-black">{room.student_name}</span>
              <span className="block truncate text-[10px] font-semibold opacity-80">
                {room.borrowed_item}
              </span>
            </div>

            <div className="student-sprite">
              <span className="student-head" />
              <span className="student-body" />
              <span className="student-arm left" />
              <span className="student-arm right" />
            </div>
          </div>
        ) : (
          <div className="empty-room-label">No class / lights off</div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs">
        <span
          className={`rounded-full px-3 py-1 font-black ${
            occupied
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
          }`}
        >
          {occupied ? 'Occupied' : 'Available'}
        </span>

        {occupied && (
          <button
            onClick={onReturn}
            disabled={returning}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-black text-orange-700 ring-1 ring-orange-100 transition hover:bg-orange-50 disabled:opacity-60 dark:bg-slate-950 dark:text-orange-300 dark:ring-slate-700"
          >
            <RefreshCcw size={12} />
            Return
          </button>
        )}
      </div>
    </div>
  );
}