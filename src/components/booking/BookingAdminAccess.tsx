import { LockKeyhole } from 'lucide-react';

export const OPEN_BOOKING_ADMIN = 'soulor:open-booking-admin';

export function BookingAdminAccess() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_BOOKING_ADMIN))}
      className="inline-flex items-center gap-2 text-sm text-white/70 hover:text-[var(--booking-accent)] transition-colors"
    >
      <LockKeyhole size={16} /> Gérer les réservations (admin)
    </button>
  );
}
