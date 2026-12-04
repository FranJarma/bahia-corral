'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';

import type { PolicyDraft, PolicyVersion } from '@/modules/policies/domain/consent';
import { ValidatedLabel } from '@/modules/shared-ui/validated-label';

const subscribeToHydration = () => () => {};
const clientIsReady = () => true;
const serverIsReady = () => false;

export function PoliciesManager({
  initial,
  initialDraft,
}: {
  initial: PolicyVersion | null;
  initialDraft: PolicyDraft | null;
}) {
  const [published, setPublished] = useState(initial);
  const [draft, setDraft] = useState(initialDraft);
  const [baseVersionId, setBaseVersionId] = useState(
    initialDraft ? initialDraft.basedOnVersionId : (initial?.id ?? null),
  );
  const [text, setText] = useState(initialDraft?.text ?? initial?.text ?? '');
  const ready = useSyncExternalStore(subscribeToHydration, clientIsReady, serverIsReady);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function persistDraft() {
    const response = await fetch('/api/admin/policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save-draft',
        text,
        expectedRevision: draft?.revision ?? null,
        expectedPublishedVersionId: baseVersionId,
      }),
    });
    const result = (await response.json()) as { draft?: PolicyDraft; error?: string };
    if (!response.ok || !result.draft)
      throw new Error(result.error ?? 'No se pudo guardar el borrador.');
    setDraft(result.draft);
    return result.draft;
  }
  async function save() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const saved = await persistDraft();
      setText(saved.text);
      setMessage('Borrador guardado. Todavía no está publicado.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el borrador.');
    } finally {
      setBusy(false);
    }
  }
  async function publish() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const saved = await persistDraft();
      const response = await fetch('/api/admin/policies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: saved.text,
          expectedPublishedVersionId: saved.basedOnVersionId,
          expectedDraftRevision: saved.revision,
        }),
      });
      const result = (await response.json()) as { policy?: PolicyVersion; error?: string };
      if (!response.ok || !result.policy)
        throw new Error(result.error ?? 'No se pudieron publicar las políticas.');
      setPublished(result.policy);
      setText(result.policy.text);
      setBaseVersionId(result.policy.id);
      setDraft({
        ...saved,
        text: result.policy.text,
        revision: saved.revision + 1,
        basedOnVersionId: result.policy.id,
      });
      setMessage('Políticas publicadas.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron publicar las políticas.');
    } finally {
      setBusy(false);
    }
  }
  async function reviewPublication() {
    setError('');
    try {
      const response = await fetch('/api/admin/policies', { cache: 'no-store' });
      const result = (await response.json()) as { policy?: PolicyVersion | null; error?: string };
      if (!response.ok || result.policy === undefined)
        throw new Error(result.error ?? 'No se pudo consultar la publicación.');
      setPublished(result.policy);
      setMessage(
        'Publicación consultada. Revisá su texto antes de usarla como referencia de tu borrador.',
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo consultar la publicación.');
    }
  }
  const needsReview = baseVersionId !== (published?.id ?? null);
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
        Guardar un borrador permite continuar después. Cada publicación conserva las condiciones de
        las reservas anteriores.
      </p>
      {!published && (
        <p role="status" className="text-sm font-semibold">
          Publicá las políticas para habilitar nuevas reservas.
        </p>
      )}
      <fieldset disabled={!ready || busy} className="grid min-w-0 gap-5">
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
        {needsReview && (
          <div className="grid gap-3 rounded-xl border border-sand p-4 text-sm">
            <p>
              El borrador parte de una publicación anterior. Revisá las condiciones vigentes antes
              de publicar.
            </p>
            <Link
              className="font-semibold underline"
              href="/terminos-y-condiciones"
              target="_blank"
              rel="noreferrer"
            >
              Leer publicación vigente
            </Link>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setBaseVersionId(published?.id ?? null)}
            >
              Revisé la publicación; conservar mi borrador
            </button>
          </div>
        )}
        <div className="admin-form-actions">
          <button type="button" className="secondary-button" onClick={() => void save()}>
            Guardar borrador
          </button>
          <button className="primary-button" disabled={needsReview}>
            {busy ? 'Publicando…' : 'Publicar políticas'}
          </button>
          <button
            type="button"
            className="text-sm font-semibold underline"
            onClick={() => void reviewPublication()}
          >
            Revisar publicación vigente
          </button>
        </div>
      </fieldset>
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
    </form>
  );
}
