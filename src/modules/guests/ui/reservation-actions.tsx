'use client';

import { useState } from 'react';

export function ResumeGuestReservation({ reference }: { reference: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function resume() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/public/checkout/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference }),
      });
      const data = (await response.json()) as { error?: string };
      if (response.status === 401) {
        window.location.assign('/mis-reservas');
        return;
      }
      if (!response.ok) throw new Error(data.error ?? 'No pudimos recuperar la reserva.');
      window.location.assign('/reservar');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos continuar.');
      setBusy(false);
    }
  }
  return (
    <div className="mt-6 grid justify-items-start gap-3">
      <button
        type="button"
        className="primary-button"
        disabled={busy}
        onClick={() => void resume()}
      >
        {busy ? 'Recuperando…' : 'Continuar reserva'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
export function GuestAccessLogout() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function logout() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/public/guest/logout', { method: 'POST' });
      if (!response.ok) throw new Error('No pudimos cerrar el acceso. Intentá nuevamente.');
      window.location.assign('/mis-reservas');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos cerrar el acceso.');
      setBusy(false);
    }
  }
  return (
    <div className="grid justify-items-end gap-2">
      <button
        type="button"
        onClick={() => void logout()}
        disabled={busy}
        className="text-xs font-semibold underline underline-offset-4"
      >
        {busy ? 'Cerrando…' : 'Cerrar acceso'}
      </button>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
