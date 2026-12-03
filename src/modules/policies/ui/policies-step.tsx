'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { POLICY_CONSENT_LABEL, type PolicyVersion } from '@/modules/policies/domain/consent';
import { ValidatedLabel } from '@/modules/shared-ui/validated-label';

type PolicyData = { policy: PolicyVersion; accepted: boolean; acceptedAt: string | null };
export function PoliciesStep({
  checkoutToken,
  disabled,
  onReadyChange,
  onAccepted,
}: {
  checkoutToken: string;
  disabled: boolean;
  onReadyChange: (ready: boolean) => void;
  onAccepted: () => void;
}) {
  const [data, setData] = useState<PolicyData | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setData(null);
    setChecked(false);
    setError('');
    const controller = new AbortController();
    fetch('/api/public/checkout/consent', { headers: { 'x-bahia-checkout-token': checkoutToken }, signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const result = (await response.json()) as PolicyData & { error?: string };
        if (!response.ok) throw new Error(result.error ?? 'No se pudieron cargar las políticas.');
        if (!controller.signal.aborted) setData(result);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : 'No se pudieron cargar las políticas.');
      });
    return () => controller.abort();
  }, [checkoutToken]);
  const ready = Boolean(data && (data.accepted || checked) && !busy && !disabled);
  useEffect(() => {
    onReadyChange(ready);
    return () => onReadyChange(false);
  }, [onReadyChange, ready]);
  async function accept() {
    if (!ready || !data) return;
    if (data.accepted) {
      onAccepted();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/public/checkout/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkoutToken, policyVersionId: data.policy.id, accepted: true }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'No se pudo registrar la aceptación.');
      onAccepted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar la aceptación.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      id="booking-policies-form"
      className="mt-6 grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void accept();
      }}
    >
      {!data && !error && (
        <p role="status" className="text-sm">
          Cargando políticas…
        </p>
      )}
      {data && (
        <>
          <div className="rounded-xl border border-sand bg-cream p-5">
            <p className="whitespace-pre-wrap text-sm leading-7">{data.policy.text}</p>
          </div>
          <Link
            className="min-h-11 text-sm font-semibold underline underline-offset-4"
            href={'/terminos-y-condiciones?version=' + data.policy.id}
            target="_blank"
            rel="noreferrer"
          >
            Leer estas condiciones en otra pestaña
          </Link>
          {data.accepted ? (
            <p role="status" className="text-sm leading-6">
              Estas políticas ya fueron aceptadas para tu reserva.
            </p>
          ) : (
            <ValidatedLabel className="policy-consent text-sm leading-6">
              {POLICY_CONSENT_LABEL}
              <input
                type="checkbox"
                required
                checked={checked}
                disabled={disabled || busy}
                onChange={(event) => setChecked(event.target.checked)}
                className="h-6 w-6 accent-ink"
              />
            </ValidatedLabel>
          )}
          <button className="primary-button hidden w-full md:inline-flex" disabled={!ready}>
            {busy ? 'Guardando…' : 'Continuar al pago'}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
