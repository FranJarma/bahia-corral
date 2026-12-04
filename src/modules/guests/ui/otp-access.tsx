'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { ValidatedLabel } from '@/modules/shared-ui/validated-label';

type AccessResult = { resumeCheckout: boolean; recoveryPending?: boolean };
export function OtpAccess({
  initialEmail = '',
  intent = 'PORTAL',
  embedded = false,
  onVerified,
  onCancel,
}: {
  initialEmail?: string;
  intent?: 'PORTAL' | 'CHECKOUT';
  embedded?: boolean;
  onVerified?: (result: AccessResult) => void;
  onCancel?: () => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [step, setStep] = useState<'REQUEST' | 'VERIFY'>('REQUEST');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [clock, setClock] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const remaining = Math.max(0, Math.ceil((resendAt - clock) / 1000));
  useEffect(() => {
    if (step !== 'VERIFY') return;
    codeRef.current?.focus();
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step]);
  async function requestCode() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/public/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), intent }),
      });
      const data = (await response.json()) as { error?: string; challengeId?: string };
      if (!response.ok || !data.challengeId)
        throw new Error(data.error ?? 'No pudimos enviar el código. Intentá nuevamente.');
      setChallengeId(data.challengeId);
      setCode('');
      setStep('VERIFY');
      setClock(Date.now());
      setResendAt(Date.now() + 30000);
      setMessage('Enviamos el código a ' + email.trim() + '. Revisá también la carpeta de spam.');
      codeRef.current?.focus();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos enviar el código.');
    } finally {
      setBusy(false);
    }
  }
  async function verifyCode() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/public/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), challengeId, code }),
      });
      const data = (await response.json()) as {
        error?: string;
        resumeCheckout?: boolean;
        recoveryPending?: boolean;
      };
      if (!response.ok) throw new Error(data.error ?? 'No pudimos verificar el código.');
      const result = {
        resumeCheckout: Boolean(data.resumeCheckout),
        recoveryPending: data.recoveryPending,
      };
      if (onVerified) onVerified(result);
      else
        window.location.assign(
          intent === 'CHECKOUT' && result.resumeCheckout ? '/reservar' : '/mis-reservas',
        );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos continuar.');
      codeRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className={embedded ? 'mt-6 grid gap-4' : 'surface-card grid gap-4 p-6 md:p-7'}
      onSubmit={(e) => {
        e.preventDefault();
        void (step === 'REQUEST' ? requestCode() : verifyCode());
      }}
    >
      {!embedded && (
        <h2 className="editorial text-2xl">
          {step === 'REQUEST' ? 'Accedé a tus reservas' : 'Revisá tu correo'}
        </h2>
      )}
      <p className="text-sm leading-6 text-muted">
        {step === 'REQUEST'
          ? 'Ingresá el correo que usaste al reservar. Te enviaremos un código para acceder.'
          : 'Ingresá el código de seis dígitos. Vence en cinco minutos.'}
      </p>
      {step === 'REQUEST' ? (
        <ValidatedLabel className="grid gap-2 text-sm font-semibold">
          Correo electrónico
          <input
            ref={emailRef}
            required
            type="email"
            autoComplete="email"
            maxLength={320}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby={error ? errorId : undefined}
            disabled={busy}
          />
        </ValidatedLabel>
      ) : (
        <>
          <p className="min-w-0 break-words text-sm font-semibold">{email.trim()}</p>
          <ValidatedLabel className="grid gap-2 text-sm font-semibold">
            Código de seis dígitos
            <input
              ref={codeRef}
              required
              pattern="[0-9]{6}"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={12}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-describedby={error ? errorId : undefined}
              aria-invalid={Boolean(error)}
              disabled={busy}
              className="text-center text-lg tracking-[.3em]"
            />
          </ValidatedLabel>
        </>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm leading-6 text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="break-words text-xs leading-6 text-muted">
          {message}
        </p>
      )}
      <button className="primary-button w-full" type="submit" disabled={busy}>
        {busy ? 'Procesando…' : step === 'REQUEST' ? 'Recibir código' : 'Verificar y continuar'}
      </button>
      {step === 'VERIFY' && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
          <button
            type="button"
            disabled={busy || remaining > 0}
            onClick={() => void requestCode()}
            className="underline underline-offset-4 disabled:cursor-default disabled:opacity-60"
          >
            {remaining > 0 ? 'Reenviar código en ' + remaining + ' s' : 'Reenviar código'}
          </button>
          <button
            type="button"
            disabled={busy}
            className="underline underline-offset-4"
            onClick={() => {
              setStep('REQUEST');
              setChallengeId('');
              setCode('');
              setError('');
              setMessage('');
              window.setTimeout(() => emailRef.current?.focus(), 0);
            }}
          >
            Cambiar correo
          </button>
        </div>
      )}
      {onCancel && (
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="justify-self-start text-xs font-semibold underline underline-offset-4"
        >
          Volver a elegir estadía
        </button>
      )}
    </form>
  );
}
