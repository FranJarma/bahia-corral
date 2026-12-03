'use client';

import { useEffect, useState } from 'react';

import type { ReservationGuestData } from '@/modules/guests/domain/guest-profile';
import { GuestProfileFields } from '@/modules/guests/ui/guest-profile-fields';
import { ValidatedLabel } from '@/modules/shared-ui/validated-label';

type Draft = {
  kind: 'ADULT' | 'CHILD';
  role: 'BOOKER' | 'COMPANION';
  profile: Record<string, string>;
};
export function ReservationOccupants({ reservationId }: { reservationId: string }) {
  const [data, setData] = useState<ReservationGuestData | null>(null);
  const [people, setPeople] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/reservations/' + reservationId, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        const result = (await response.json()) as {
          guestData?: ReservationGuestData;
          error?: string;
        };
        if (!response.ok || !result.guestData)
          throw new Error(result.error ?? 'No se pudieron cargar los huéspedes.');
        if (controller.signal.aborted) return;
        setData(result.guestData);
        setPeople(
          result.guestData.occupants.map((person) => ({
            kind: person.kind,
            role: person.role,
            profile: Object.fromEntries(
              Object.entries(person.profile).map(([key, value]) => [key, value ?? '']),
            ),
          })),
        );
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los huéspedes.');
      });
    return () => controller.abort();
  }, [reservationId]);
  function update(index: number, field: string, value: string) {
    setPeople((current) =>
      current.map((person, i) =>
        i === index ? { ...person, profile: { ...person.profile, [field]: value } } : person,
      ),
    );
  }
  async function save() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/reservations/' + reservationId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'occupants',
          occupants: people,
          expectedRevision: data?.revision,
        }),
      });
      const result = (await response.json()) as { error?: string; revision?: number };
      if (!response.ok) throw new Error(result.error ?? 'No se pudieron guardar los huéspedes.');
      if (typeof result.revision !== 'number')
        throw new Error('No se pudo verificar la revisión guardada.');
      setData((current) => (current ? { ...current, revision: result.revision! } : current));
      setMessage('Huéspedes de la estadía guardados.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron guardar los huéspedes.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid gap-5 border-t border-sand pt-6" aria-label="Huéspedes de la estadía">
      <h3 className="editorial text-2xl">Huéspedes de la estadía</h3>
      <p className="text-sm leading-6 text-muted">
        Registrá las personas que se alojan. El titular no se incorpora automáticamente.
      </p>
      {!data && !error && <p role="status">Cargando huéspedes…</p>}
      {data && (
        <form
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {!data.booker && (
            <p className="text-sm text-muted">
              Los datos del titular de esta reserva anterior están pendientes de completar.
            </p>
          )}
          <p className="text-sm text-muted">
            La reserva admite {data.adults} adultos y {data.children} menores.
          </p>
          <div className="flex flex-wrap gap-3">
            {data.booker && !people.some((person) => person.role === 'BOOKER') && (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => {
                  const profile = Object.fromEntries(
                    Object.entries(data.booker!).map(([key, value]) => [key, value ?? '']),
                  );
                  setPeople((current) => [...current, { kind: 'ADULT', role: 'BOOKER', profile }]);
                }}
              >
                Agregar titular a los alojados
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              disabled={busy || people.length >= data.adults + data.children}
              onClick={() =>
                setPeople((current) => [
                  ...current,
                  { kind: 'ADULT', role: 'COMPANION', profile: {} },
                ])
              }
            >
              Agregar acompañante
            </button>
          </div>
          {people.map((person, index) => (
            <fieldset key={index} className="grid gap-4 rounded-xl border border-sand p-4">
              <legend className="px-2 text-sm font-semibold">Ocupante {index + 1}</legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm">
                  {person.role === 'BOOKER' ? 'Titular' : 'Acompañante'}
                </span>
                <button
                  type="button"
                  className="text-sm font-semibold underline"
                  disabled={busy}
                  onClick={() => setPeople((current) => current.filter((_, i) => i !== index))}
                >
                  Retirar ocupante
                </button>
              </div>
              <label className="public-form-label">
                Tipo de huésped
                <select
                  value={person.kind}
                  onChange={(event) => {
                    const kind = event.target.value as Draft['kind'];
                    setPeople((current) =>
                      current.map((item, i) => (i === index ? { ...item, kind } : item)),
                    );
                  }}
                >
                  <option value="ADULT">Adulto</option>
                  <option value="CHILD">Menor</option>
                </select>
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <ValidatedLabel className="public-form-label">
                  Nombre
                  <input
                    required
                    value={person.profile.firstName ?? ''}
                    onChange={(event) => update(index, 'firstName', event.target.value)}
                  />
                </ValidatedLabel>
                <ValidatedLabel className="public-form-label">
                  Apellido
                  <input
                    required
                    value={person.profile.lastName ?? ''}
                    onChange={(event) => update(index, 'lastName', event.target.value)}
                  />
                </ValidatedLabel>
              </div>
              <GuestProfileFields
                value={person.profile}
                required={false}
                onChange={(field, value) => update(index, field, value)}
              />
              <p className="text-xs leading-5 text-muted">
                Los datos faltantes quedan identificados para completarlos. No se requiere cuenta ni
                correo del acompañante.
              </p>
            </fieldset>
          ))}
          <button className="primary-button" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar huéspedes'}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-positive">
          {message}
        </p>
      )}
    </section>
  );
}
