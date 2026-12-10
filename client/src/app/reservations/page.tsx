'use client';

import { useState } from 'react';
import { FloatingInput, MagneticButton } from '@/components/ui/Primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { useUIStore } from '@/stores/uiStore';
import type { Reservation } from '@/types/cremora';

export default function ReservationsPage() {
  const pushToast = useUIStore((s) => s.pushToast);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [dateTime, setDateTime] = useState('2026-12-12T10:30');
  const [seatingPreference, setSeatingPreference] = useState<'window' | 'courtyard' | 'bar' | 'quiet'>('window');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState<Reservation | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const created = await apiFetch<Reservation>('/reservations', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          phone,
          partySize,
          dateTime,
          seatingPreference,
          notes,
        }),
      });
      setConfirmed(created);
      pushToast({
        title: `Table Reserved · ${created.reservationCode}`,
        description: `We look forward to hosting ${created.partySize} guests.`,
      });
    } catch (err) {
      pushToast({
        title: 'Reservation failed',
        description: err instanceof ApiError ? err.message : 'Check your booking details',
        tone: 'warning',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Pali Hill Courtyard</p>
      <h1 className="mt-2 font-serif text-5xl font-light italic text-ink">Reserve a Table</h1>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Book a sunlit travertine table in our olive courtyard, espresso slow bar, or quiet reading
        corner.
      </p>

      {confirmed ? (
        <div className="mt-8 rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8">
          <p className="text-[10px] uppercase tracking-[0.2em] text-pistachio">Confirmed</p>
          <h2 className="mt-2 font-serif text-3xl italic text-ink">{confirmed.reservationCode}</h2>
          <p className="mt-2 text-xs text-muted">
            Table for {confirmed.partySize} ({confirmed.seatingPreference} seating) on{' '}
            {confirmed.dateTime}. Confirmation sent to {confirmed.email}.
          </p>
          <MagneticButton className="mt-6" onClick={() => setConfirmed(null)}>
            Book another table
          </MagneticButton>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)]"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <FloatingInput label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <FloatingInput label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <FloatingInput label="Phone" required value={phone} onChange={(e) => setPhone(e.target.value)} />
            <FloatingInput
              label="Date & Time"
              type="datetime-local"
              required
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Party Size</p>
              <div className="mt-2 flex gap-2">
                {[1, 2, 4, 6, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPartySize(n)}
                    className={`h-9 w-9 rounded-full border text-xs ${
                      partySize === n
                        ? 'border-ink bg-ink text-cream'
                        : 'border-[var(--hairline)] text-ink'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Seating</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(['window', 'courtyard', 'bar', 'quiet'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSeatingPreference(s)}
                    className={`rounded-full border px-3 py-1.5 text-xs capitalize ${
                      seatingPreference === s
                        ? 'border-ink bg-ink text-cream'
                        : 'border-[var(--hairline)] text-ink'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <FloatingInput label="Special Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />

          <MagneticButton type="submit" loading={loading} size="lg" className="w-full">
            Confirm Reservation
          </MagneticButton>
        </form>
      )}
    </main>
  );
}
