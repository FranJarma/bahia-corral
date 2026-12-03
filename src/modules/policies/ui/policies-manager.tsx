'use client';

import { useState } from 'react';

import type { PolicyVersion } from '@/modules/policies/domain/consent';
import { ValidatedLabel } from '@/modules/shared-ui/validated-label';

export function PoliciesManager({ initial }: { initial: PolicyVersion | null }) {
  const [published, setPublished] = useState(initial);
  const [text, setText] = useState(initial?.text ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function publish() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/policies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, expectedPublishedVersionId: published?.id ?? null }),
      });
      const result = (await response.json()) as { policy?: PolicyVersion; error?: string };
      if (!response.ok || !result.policy)
        throw new Error(result.error ?? 'No se pudieron publicar las políticas.');
      setPublished(result.policy);
      setText(result.policy.text);
      setMessage('Políticas publicadas.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron publicar las políticas.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="admin-form surface-card p-6"
      onSubmit={(event) => {
        event.preventDefault();
        void publish();
      }}
    >
      <p className="text-sm leading-6 text-muted">
        Ingresá las condiciones aprobadas del establecimiento, reservas, cancelaciones y reintegros.
        Cada publicación crea una versión nueva y conserva las condiciones de las reservas
        anteriores.
      </p>
      {!published && (
        <p role="status" className="text-sm font-semibold">
          Publicá las políticas para habilitar nuevas reservas.
        </p>
      )}
      <ValidatedLabel className="public-form-label">
        Texto de las políticas
        <textarea
          required
          minLength={20}
          maxLength={50000}
          rows={18}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </ValidatedLabel>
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
      <div className="admin-form-actions">
        <button className="primary-button" disabled={busy}>
          {busy ? 'Publicando…' : 'Publicar políticas'}
        </button>
      </div>
    </form>
  );
}
