'use client';

import { ArrowRight, CalendarDays, Check, ChevronDown, Clock3, Home, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { PUBLIC_UNITS } from '@/modules/accommodations/domain/seed-units';
import type { CheckoutSession } from '@/modules/availability/domain/checkout-session';
import { guestProfileSchema } from '@/modules/guests/domain/guest-profile';
import { GuestProfileFields } from '@/modules/guests/ui/guest-profile-fields';
import { OtpAccess } from '@/modules/guests/ui/otp-access';
import { PoliciesStep } from '@/modules/policies/ui/policies-step';
import { DatePicker } from '@/modules/shared-ui/date-picker';
import { ValidatedLabel } from '@/modules/shared-ui/validated-label';

type Step = 'DATES' | 'CONTACT' | 'POLICIES' | 'PAYMENT';
type Hold = {
  holdId: string;
  quoteId: string;
  expiresAt: string;
  serverTime?: string;
  totalCents: string;
  depositCents: string;
  checkoutToken: string;
  status?: 'ACTIVE' | 'VERIFYING' | 'UNCERTAIN';
};
type StartResponse = Hold | (CheckoutSession & { resumed: true });
type ApiError = { error?: string; code?: string };
class PublicCheckoutError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}
type CheckoutOutcome = { status: string; reference: string; expired?: boolean } | null;
type SessionResponse = { checkout: CheckoutSession | null; outcome?: CheckoutOutcome };

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const json = (await response.json()) as T & ApiError;
  if (!response.ok)
    throw new PublicCheckoutError(json.error || 'No pudimos completar la operación.', json.code);
  return json;
}
function formatCents(value: string) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(Number(BigInt(value)) / 100);
}
function formatDay(value: string) {
  if (!value) return 'A definir';
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T12:00:00Z`));
}
function numberOfNights(checkin: string, checkout: string) {
  const start = Date.parse(`${checkin}T12:00:00Z`),
    end = Date.parse(`${checkout}T12:00:00Z`);
  return Number.isFinite(start) && Number.isFinite(end)
    ? Math.max(0, Math.round((end - start) / 86400000))
    : 0;
}

export function BookingForm({
  defaultSlug,
  defaultCheckin = '',
  defaultCheckout = '',
  defaultAdults = 2,
  defaultMinors = 0,
}: {
  defaultSlug?: string;
  defaultCheckin?: string;
  defaultCheckout?: string;
  defaultAdults?: number;
  defaultMinors?: number;
}) {
  const [slug, setSlug] = useState(
    defaultSlug && PUBLIC_UNITS.some((u) => u.slug === defaultSlug)
      ? defaultSlug
      : PUBLIC_UNITS[0].slug,
  );
  const [unitId, setUnitId] = useState('');
  const [checkin, setCheckin] = useState(defaultCheckin);
  const [checkout, setCheckout] = useState(defaultCheckout);
  const [adults, setAdults] = useState(Math.max(1, Math.min(8, defaultAdults)));
  const [children, setChildren] = useState<number[]>(
    Array.from({ length: Math.max(0, Math.min(7, defaultMinors)) }, () => 0),
  );
  const [step, setStep] = useState<Step>('DATES');
  const [hold, setHold] = useState<Hold | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [personal, setPersonal] = useState<Record<string, string>>({ documentType: 'DNI' });
  const [reservationId, setReservationId] = useState('');
  const [policyReady, setPolicyReady] = useState(false);
  const [purpose, setPurpose] = useState<'DEPOSIT' | 'FULL'>('DEPOSIT');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recoveryRequired, setRecoveryRequired] = useState(false);
  const [clock, setClock] = useState(0);
  const [clockOffset, setClockOffset] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [notice, setNotice] = useState('');
  const [reservationReference, setReservationReference] = useState('');
  const [today] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const unit = useMemo(() => PUBLIC_UNITS.find((u) => u.slug === slug), [slug]);
  const nights = numberOfNights(checkin, checkout);
  const capacity = unit?.capacityTotal ?? 8;
  const expired = Boolean(
    hold &&
    clock >= new Date(hold.expiresAt).getTime() &&
    (!hold.status || hold.status === 'ACTIVE'),
  );
  const seconds = hold
    ? Math.max(0, Math.ceil((new Date(hold.expiresAt).valueOf() - clock) / 1000))
    : 0;
  const activeHoldId = hold?.holdId;
  const paymentInProgress = hold?.status === 'VERIFYING' || hold?.status === 'UNCERTAIN';
  const blocked =
    busy || restoring || expired || recoveryRequired || (step === 'PAYMENT' && paymentInProgress);
  const total = hold ? formatCents(hold.totalCents) : null;
  const deposit = hold ? formatCents(hold.depositCents) : null;

  const restoreCheckout = useCallback((current: CheckoutSession, showNotice = true) => {
    setSlug(current.slug);
    setUnitId(current.unitId);
    setCheckin(current.checkin);
    setCheckout(current.checkout);
    setAdults(current.adults);
    setChildren(current.childAges);
    setHold({
      ...current,
      status:
        current.status === 'VERIFYING' || current.status === 'UNCERTAIN'
          ? current.status
          : 'ACTIVE',
    });
    const serverNow = current.serverTime ? Date.parse(current.serverTime) : Date.now();
    setClockOffset(serverNow - Date.now());
    setClock(serverNow);
    setReservationId(current.reservationId ?? '');
    setReservationReference(current.reference ?? '');
    if (current.contact) {
      setFirstName(current.contact.firstName);
      setLastName(current.contact.lastName);
      setEmail(current.contact.email);
      setPhone(current.contact.phone);
      setPersonal({
        documentType: current.contact.documentType ?? '',
        documentNumber: current.contact.documentNumber ?? '',
        address: current.contact.address ?? '',
        nationality: current.contact.nationality ?? '',
        province: current.contact.province ?? '',
        country: current.contact.country ?? '',
      });
    }
    setStep(
      current.reservationId && guestProfileSchema.safeParse(current.contact).success
        ? current.policyAccepted
          ? 'PAYMENT'
          : 'POLICIES'
        : 'CONTACT',
    );
    if (showNotice) setNotice('Retomamos tu reserva en curso. El plazo original se mantiene.');
  }, []);
  const closeCheckout = useCallback((outcome?: CheckoutOutcome) => {
    setHold(null);
    setReservationId('');
    setReservationReference('');
    setStep('DATES');
    setNotice(
      outcome && ['CONFIRMED', 'IN_STAY', 'COMPLETED'].includes(outcome.status)
        ? 'Tu reserva está confirmada. Podés consultarla en Mis reservas.'
        : outcome?.status === 'CANCELLED'
          ? 'La reserva fue anulada. Podés consultar nuevamente la disponibilidad.'
          : outcome?.expired === false
            ? 'El pago no se completó. El alojamiento se liberó y podés consultar nuevamente la disponibilidad.'
            : 'El plazo de 10 minutos venció y la reserva no se completó. Consultá nuevamente la disponibilidad para empezar.',
    );
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/checkout/session', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('No pudimos recuperar tu reserva. Intentá nuevamente.');
        return response.json() as Promise<SessionResponse>;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.checkout) restoreCheckout(data.checkout);
        else if (data.outcome) closeCheckout(data.outcome);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : 'No pudimos recuperar tu reserva.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false);
      });
    return () => controller.abort();
  }, [restoreCheckout, closeCheckout]);
  useEffect(() => {
    if (!expired) return;
    const controller = new AbortController();
    fetch('/api/public/checkout/session', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error('No pudimos actualizar el vencimiento. Volvé a intentarlo.');
        return response.json() as Promise<SessionResponse>;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.checkout) {
          restoreCheckout(data.checkout);
          return;
        }
        closeCheckout(data.outcome);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : 'No pudimos actualizar tu reserva.');
      });
    return () => controller.abort();
  }, [expired, restoreCheckout, closeCheckout]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      setUnitId('');
      setError('');
    });
    fetch(`/api/public/units?slug=${encodeURIComponent(slug)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error('Servicio de reservas no disponible');
        return r.json();
      })
      .then((value: { unit: { id: string } }) => {
        if (!controller.signal.aborted) setUnitId(value.unit.id);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('No pudimos cargar el alojamiento. Intentá nuevamente.');
      });
    return () => controller.abort();
  }, [slug]);
  useEffect(() => {
    if (!hold) return;
    const update = () => setClock(Date.now() + clockOffset);
    const id = window.setInterval(update, 1000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', update);
    };
  }, [hold, clockOffset]);

  useEffect(() => {
    if (!activeHoldId || !paymentInProgress) return;
    const controller = new AbortController();
    let pending = false;
    const refresh = () => {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      fetch('/api/public/checkout/session', { cache: 'no-store', signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error('No pudimos verificar el estado del pago.');
          return response.json() as Promise<SessionResponse>;
        })
        .then((data) => {
          if (controller.signal.aborted) return;
          if (data.checkout) restoreCheckout(data.checkout, false);
          else closeCheckout(data.outcome);
        })
        .catch(() => {
          /* La falta de respuesta conserva el bloqueo hasta verificar el pago. */
        })
        .finally(() => {
          pending = false;
        });
    };
    const id = window.setInterval(refresh, 5000);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.clearInterval(id);
      window.removeEventListener('focus', refresh);
    };
  }, [activeHoldId, paymentInProgress, restoreCheckout, closeCheckout]);

  useEffect(() => {
    if (!summaryOpen) return;
    const prior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSummaryOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => {
      document.body.style.overflow = prior;
      window.removeEventListener('keydown', close);
    };
  }, [summaryOpen]);

  async function begin() {
    setError('');
    setBusy(true);
    try {
      if (!unitId) throw new Error('El alojamiento no está disponible para reservar.');
      if (!checkin || !checkout || checkin >= checkout)
        throw new Error('Elegí una salida posterior a la llegada.');
      if (adults + children.length > capacity)
        throw new Error('La cantidad de huéspedes supera la capacidad de este alojamiento.');
      const next = await post<StartResponse>('/api/public/checkout/start', {
        unitId,
        checkin,
        checkout,
        adults,
        childAges: children,
      });
      if ('resumed' in next && next.resumed) restoreCheckout(next);
      else {
        setHold(next);
        const serverNow = next.serverTime ? Date.parse(next.serverTime) : Date.now();
        setClockOffset(serverNow - Date.now());
        setClock(serverNow);
        setStep('CONTACT');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar tu reserva.');
    } finally {
      setBusy(false);
    }
  }
  async function saveContact() {
    if (!hold || expired) return;
    setError('');
    setBusy(true);
    try {
      const result = await post<{ reservationId: string; reference: string }>(
        '/api/public/checkout/guest',
        {
          holdId: hold.holdId,
          checkoutToken: hold.checkoutToken,
          contact: { firstName, lastName, email, phone, ...personal },
        },
      );
      setReservationId(result.reservationId);
      setReservationReference(result.reference);
      setStep('POLICIES');
    } catch (e) {
      if (e instanceof PublicCheckoutError && e.code === 'CHECKOUT_RECOVERY_REQUIRED') {
        setHold(null);
        setReservationId('');
        setReservationReference('');
        setNotice('');
        setError('');
        setRecoveryRequired(true);
        try {
          await post('/api/public/checkout/recover', { email });
          window.location.reload();
        } catch {
          /* Sin sesión de correo, se muestra el formulario de verificación. */
        }
      } else setError(e instanceof Error ? e.message : 'No se pudieron guardar tus datos.');
    } finally {
      setBusy(false);
    }
  }
  async function initiatePayment() {
    if (!hold || !reservationId || expired || paymentInProgress) return;
    setBusy(true);
    setError('');
    try {
      const result = await post<{ checkoutUrl: string }>('/api/public/checkout/pay', {
        reservationId,
        purpose,
        checkoutToken: hold.checkoutToken,
      });
      if (!result.checkoutUrl.startsWith('https://')) throw new Error('URL de pago inválida');
      window.location.assign(result.checkoutUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos iniciar el pago.');
    } finally {
      setBusy(false);
    }
  }
  function next() {
    if (step === 'DATES') void begin();
    else if (step === 'CONTACT') void saveContact();
    else void initiatePayment();
  }
  const steps: { id: Step; label: string; Icon: typeof Home }[] = [
    { id: 'DATES', label: 'Estadía y cabaña', Icon: Home },
    { id: 'CONTACT', label: 'Datos', Icon: CalendarDays },
    { id: 'POLICIES', label: 'Políticas', Icon: Check },
    { id: 'PAYMENT', label: 'Pago', Icon: Check },
  ];
  const buttonText =
    step === 'DATES'
      ? 'Continuar'
      : step === 'CONTACT'
        ? 'Continuar a políticas'
        : step === 'POLICIES'
          ? 'Continuar al pago'
          : 'Pagar con Mercado Pago';
  return (
    <div className="pb-28 md:pb-0">
      <nav className="public-breadcrumb hidden md:flex" aria-label="Migas de pan">
        <Link href="/">Inicio</Link>
        <span>/</span>
        <Link href="/alojamientos">Alojamientos</Link>
        <span>/</span>
        <span>{unit?.name}</span>
        <span>/</span>
        <strong className="text-ink">Completar reserva</strong>
      </nav>
      <h1 className="editorial mt-4 text-center text-[39px] leading-tight md:mt-5 md:text-left md:text-[50px]">
        {step === 'DATES'
          ? 'Completá tu reserva'
          : step === 'CONTACT'
            ? 'Tus datos para reservar'
            : step === 'POLICIES'
              ? 'Políticas de tu reserva'
              : 'Elegí cómo pagar'}
      </h1>
      <p className="mt-2 max-w-[520px] text-center text-[12px] leading-6 text-muted md:text-left">
        {step === 'DATES'
          ? 'Ajustá las fechas y cuántos son. A la derecha ves siempre la reserva que estás armando. En pocos pasos la confirmás.'
          : step === 'CONTACT'
            ? 'Completá tus datos para vincular la reserva con tu email. No necesitás crear una cuenta.'
            : step === 'POLICIES'
              ? 'Revisá las condiciones del establecimiento, de reserva y cancelación antes de pagar.'
              : 'Tu estadía está protegida temporalmente. Elegí si preferís pagar la seña o la estadía completa.'}
      </p>
      <div className="my-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 md:my-9">
        <p className="text-[11px] leading-5 text-muted md:hidden">
          1 Estadía → 2 Datos y pago → 3 Confirmación
        </p>
        <ol className="hidden items-center gap-4 text-xs md:flex" aria-label="Pasos de tu reserva">
          {steps.map(({ id, label, Icon }, i) => (
            <li className="flex items-center gap-2" key={String(id)}>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full border ${step === id ? 'border-ink bg-ink text-white' : 'border-[#ded2c2] text-muted'}`}
              >
                <Icon size={16} />
              </span>
              <span className={step === id ? 'font-semibold' : 'text-muted'}>
                {i + 1}. {String(label)}
              </span>
              {i < 2 && <span className="ml-2 h-px w-8 bg-[#dfd4c3] lg:w-14" />}
            </li>
          ))}
        </ol>
        {hold && (
          <div
            role={paymentInProgress ? 'status' : 'timer'}
            aria-label={
              paymentInProgress ? 'Estado del pago' : 'Tiempo restante para completar la reserva'
            }
            aria-live={paymentInProgress ? 'polite' : 'off'}
            className="ml-auto inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full bg-[#fff0db] px-3 text-[12px] font-semibold text-[#995412]"
          >
            <Clock3 size={16} aria-hidden="true" />
            {paymentInProgress ? (
              <span>Verificando pago</span>
            ) : (
              <>
                <span>Tiempo restante</span>
                <span className="tabular-nums">
                  {String(Math.floor(seconds / 60)).padStart(2, '0')}:
                  {String(seconds % 60).padStart(2, '0')}
                </span>
              </>
            )}
          </div>
        )}
      </div>
      <div className="mt-7 grid items-start gap-6 md:mt-0 md:grid-cols-[minmax(0,1.5fr)_minmax(315px,.9fr)] md:gap-8">
        <div className="rounded-2xl border border-[#e5d8c7] bg-cream-soft p-6 md:p-8">
          <h2 className="editorial text-[27px] md:text-[31px]">
            {recoveryRequired
              ? 'Retomá tu reserva'
              : step === 'DATES'
                ? 'Datos de tu estadía'
                : step === 'CONTACT'
                  ? 'Datos de contacto'
                  : step === 'POLICIES'
                    ? 'Condiciones de la reserva'
                    : 'Opciones de pago'}
          </h2>
          <p className="mt-2 text-xs leading-6 text-muted">
            {step === 'DATES'
              ? 'Elegí las fechas, los huéspedes, la cantidad de menores y tu cabaña.'
              : step === 'CONTACT'
                ? 'Usaremos esta información para confirmar y administrar tu reserva.'
                : 'El pago se realiza en el sitio seguro de Mercado Pago.'}
          </p>
          {restoring && (
            <p role="status" className="mt-4 text-sm text-muted">
              Buscando una reserva en curso…
            </p>
          )}
          {notice && (
            <p role="status" className="mt-4 text-sm leading-6">
              {notice}
            </p>
          )}
          {reservationReference && (
            <p className="mt-4 flex flex-wrap items-center gap-3 text-xs">
              <strong>{reservationReference}</strong>
              <span className="status-pill status-pill--pending">Por Confirmar</span>
            </p>
          )}
          {paymentInProgress && (
            <p role="status" className="mt-4 text-sm leading-6">
              Estamos verificando tu pago. Tu reserva conserva la disponibilidad mientras
              comprobamos el resultado.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-800">
              {error}
              {error.includes('reserva pendiente') && (
                <Link href="/mis-reservas" className="mt-2 block font-semibold underline">
                  Recuperar mi reserva
                </Link>
              )}
            </p>
          )}
          {recoveryRequired && (
            <OtpAccess
              initialEmail={email}
              intent="CHECKOUT"
              embedded
              onVerified={({ resumeCheckout, recoveryPending }) => {
                if (recoveryPending) {
                  window.location.assign('/mis-reservas');
                  return;
                }
                if (resumeCheckout) {
                  window.location.reload();
                  return;
                }
                setRecoveryRequired(false);
                setStep('DATES');
                setError('');
                setNotice(
                  'Tu correo quedó verificado. No hay una reserva en curso para retomar. Podés consultar tus reservas o elegir otra estadía.',
                );
              }}
              onCancel={() => {
                setRecoveryRequired(false);
                setStep('DATES');
                setError('');
              }}
            />
          )}
          {!recoveryRequired && step === 'DATES' && (
            <form
              id="booking-step-form"
              onSubmit={(event) => {
                event.preventDefault();
                void begin();
              }}
              className="mt-6 grid gap-5"
            >
              <div className="public-field-group">
                <ValidatedLabel className="public-form-label">
                  Check-in
                  <DatePicker onValueChange={setCheckin}>
                    <input
                      required
                      type="date"
                      value={checkin}
                      min={today}
                      onChange={(event) => setCheckin(event.target.value)}
                    />
                  </DatePicker>
                </ValidatedLabel>
                <ValidatedLabel className="public-form-label">
                  Check-out
                  <DatePicker onValueChange={setCheckout}>
                    <input
                      required
                      type="date"
                      value={checkout}
                      min={checkin}
                      onChange={(event) => setCheckout(event.target.value)}
                    />
                  </DatePicker>
                </ValidatedLabel>
              </div>
              <p role="status" aria-live="polite" className="text-xs text-muted">
                Cantidad de noches:{' '}
                <output aria-label="Cantidad de noches" className="font-semibold text-ink">
                  {nights > 0
                    ? `${nights} ${nights === 1 ? 'noche' : 'noches'}`
                    : 'Elegí fechas válidas'}
                </output>
              </p>
              <div className="public-field-group">
                <ValidatedLabel className="public-form-label">
                  Adultos
                  <select
                    required
                    value={adults}
                    onChange={(event) => {
                      const v = Number(event.target.value);
                      setAdults(v);
                      if (children.length + v > capacity)
                        setChildren((old) => old.slice(0, capacity - v));
                    }}
                  >
                    {Array.from({ length: capacity }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1} {i + 1 === 1 ? 'adulto' : 'adultos'}
                      </option>
                    ))}
                  </select>
                </ValidatedLabel>
                <ValidatedLabel className="public-form-label">
                  Menores
                  <select
                    required
                    value={children.length}
                    onChange={(event) =>
                      setChildren(Array.from({ length: Number(event.target.value) }, () => 0))
                    }
                  >
                    {Array.from({ length: capacity - adults + 1 }, (_, i) => (
                      <option key={i} value={i}>
                        {i} {i === 1 ? 'menor' : 'menores'}
                      </option>
                    ))}
                  </select>
                </ValidatedLabel>
              </div>
              {children.map((age, i) => (
                <label key={i} className="public-form-label">
                  Edad del menor {i + 1}
                  <select
                    value={age}
                    onChange={(event) =>
                      setChildren((old) =>
                        old.map((x, index) => (index === i ? Number(event.target.value) : x)),
                      )
                    }
                  >
                    {Array.from({ length: 18 }, (_, x) => (
                      <option key={x} value={x}>
                        {x} {x === 1 ? 'año' : 'años'}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <p className="text-[11px] leading-5 text-muted">
                Los menores de 4 años no pagan, pero todos cuentan para la capacidad.
              </p>
              <label className="public-form-label">
                Cabaña
                <div className="relative">
                  <div className="flex min-h-[88px] items-center gap-3 rounded-xl border border-[#d6c6b5] bg-white p-3">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg">
                      <Image
                        src={`/images/${unit?.slug ?? 'cabana-1'}.jpg`}
                        fill
                        sizes="80px"
                        alt=""
                        className="object-cover"
                      />
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="editorial block text-[23px]">{unit?.name}</span>
                      <span className="block text-xs font-normal text-muted">
                        Hasta {capacity} huéspedes
                      </span>
                    </span>
                    <span className="hidden text-right text-xs font-semibold sm:block">
                      {unit?.fromPrice}
                      <span className="block text-[10px] font-normal text-muted">por noche</span>
                    </span>
                    <ChevronDown size={17} />
                  </div>
                  <select
                    aria-label="Elegir alojamiento"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value)}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  >
                    {PUBLIC_UNITS.map((u) => (
                      <option key={u.code} value={u.slug}>
                        {u.name} · hasta {u.capacityTotal} huéspedes
                      </option>
                    ))}
                  </select>
                </div>
              </label>
              <button
                type="submit"
                disabled={busy || !unitId}
                className="primary-button mt-2 hidden w-full uppercase md:inline-flex"
              >
                {busy ? 'Consultando…' : 'Continuar'} <ArrowRight size={15} />
              </button>
            </form>
          )}
          {!recoveryRequired && step === 'CONTACT' && (
            <form
              id="booking-contact-form"
              onSubmit={(event) => {
                event.preventDefault();
                void saveContact();
              }}
              className="mt-6 grid gap-5"
            >
              <div className="public-field-group">
                <ValidatedLabel className="public-form-label">
                  Nombre
                  <input
                    required
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Tu nombre"
                  />
                </ValidatedLabel>
                <ValidatedLabel className="public-form-label">
                  Apellido
                  <input
                    required
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Tu apellido"
                  />
                </ValidatedLabel>
              </div>
              <ValidatedLabel className="public-form-label">
                Correo electrónico
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@email.com"
                />
              </ValidatedLabel>
              <ValidatedLabel className="public-form-label">
                Teléfono
                <input
                  required
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Tu teléfono"
                />
              </ValidatedLabel>
              <GuestProfileFields
                value={personal}
                onChange={(field, value) =>
                  setPersonal((current) => ({ ...current, [field]: value }))
                }
              />
              <p className="text-[11px] leading-6 text-muted">
                Antes del pago podrás revisar y aceptar las{' '}
                <Link className="underline" href="/terminos-y-condiciones">
                  condiciones de reserva
                </Link>
                .
              </p>
              <button
                disabled={blocked}
                type="submit"
                className="primary-button hidden w-full uppercase md:inline-flex"
              >
                Continuar a políticas <ArrowRight size={15} />
              </button>
            </form>
          )}
          {!recoveryRequired && step === 'POLICIES' && (
            <PoliciesStep
              key={hold!.checkoutToken}
              checkoutToken={hold!.checkoutToken}
              disabled={busy || restoring || expired || paymentInProgress}
              onReadyChange={setPolicyReady}
              onAccepted={() => setStep('PAYMENT')}
            />
          )}
          {!recoveryRequired && step === 'PAYMENT' && (
            <div className="mt-6 grid gap-5">
              <fieldset>
                <legend className="mb-4 text-xs font-semibold">Elegí una opción de pago</legend>
                <label
                  className={`mb-3 flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-5 ${purpose === 'DEPOSIT' ? 'border-ink' : 'border-[#dfd4c6]'}`}
                >
                  <input
                    type="radio"
                    name="purpose"
                    checked={purpose === 'DEPOSIT'}
                    onChange={() => setPurpose('DEPOSIT')}
                    className="!h-4 !min-h-0 !w-4 accent-[#173747]"
                  />
                  <span className="flex-1 text-xs font-semibold">Pagar seña (50%)</span>
                  <span className="text-xs">{deposit}</span>
                </label>
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-5 ${purpose === 'FULL' ? 'border-ink' : 'border-[#dfd4c6]'}`}
                >
                  <input
                    type="radio"
                    name="purpose"
                    checked={purpose === 'FULL'}
                    onChange={() => setPurpose('FULL')}
                    className="!h-4 !min-h-0 !w-4 accent-[#173747]"
                  />
                  <span className="flex-1 text-xs font-semibold">Pagar estadía completa</span>
                  <span className="text-xs">{total}</span>
                </label>
              </fieldset>
              <p className="text-[11px] leading-6 text-muted">
                El regreso de Mercado Pago no confirma el cobro por sí solo. Verificaremos el pago
                antes de confirmar tu reserva.
              </p>
              <button
                type="button"
                disabled={blocked}
                onClick={() => void initiatePayment()}
                className="primary-button hidden w-full uppercase md:inline-flex"
              >
                {busy ? 'Conectando…' : 'Pagar con Mercado Pago'} <ArrowRight size={15} />
              </button>
            </div>
          )}
          {!recoveryRequired && step !== 'DATES' && (
            <button
              className="mt-6 text-xs font-semibold text-ink underline underline-offset-4"
              type="button"
              onClick={() => {
                setStep(
                  step === 'PAYMENT' ? 'POLICIES' : step === 'POLICIES' ? 'CONTACT' : 'DATES',
                );
                setError('');
              }}
            >
              Volver al paso anterior
            </button>
          )}
        </div>
        <aside
          className="hidden overflow-hidden rounded-2xl border border-[#e1d5c5] bg-cream-soft md:block"
          aria-label="Resumen de tu reserva"
        >
          <div className="relative aspect-[1.65]">
            <Image
              src={`/images/${unit?.slug ?? 'cabana-1'}.jpg`}
              alt={unit?.name ?? 'Alojamiento'}
              fill
              sizes="400px"
              className="object-cover"
            />
          </div>
          <div className="p-6">
            <p className="public-kicker">Tu reserva</p>
            <h2 className="editorial mt-2 text-[27px]">{unit?.name}</h2>
            <dl className="mt-5 grid gap-3 border-y border-[#e7dccd] py-5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Fechas</dt>
                <dd className="text-right">
                  {checkin && checkout
                    ? `${formatDay(checkin)} → ${formatDay(checkout)}`
                    : 'A seleccionar'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Noches</dt>
                <dd>{nights || '–'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Huéspedes</dt>
                <dd>
                  {adults + children.length} · {adults} adultos · {children.length} menores
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex justify-between gap-3 text-xs">
              <span>Total estadía</span>
              <strong>{total ?? 'Se calcula al continuar'}</strong>
            </div>
            {hold && (
              <div className="mt-3 flex justify-between gap-3 text-xs text-muted">
                <span>Seña requerida</span>
                <span>{deposit}</span>
              </div>
            )}
            <p className="mt-4 text-[10px] leading-5 text-muted">
              {hold
                ? 'Cotización calculada por el servidor y protegida durante el checkout.'
                : 'Las tarifas son orientativas hasta que se confirme la disponibilidad.'}
            </p>
            <button
              type={step === 'PAYMENT' ? 'button' : 'submit'}
              form={
                step === 'DATES'
                  ? 'booking-step-form'
                  : step === 'CONTACT'
                    ? 'booking-contact-form'
                    : step === 'POLICIES'
                      ? 'booking-policies-form'
                      : undefined
              }
              disabled={
                blocked || (step === 'DATES' && !unitId) || (step === 'POLICIES' && !policyReady)
              }
              onClick={step === 'PAYMENT' ? next : undefined}
              className={recoveryRequired ? 'hidden' : 'primary-button mt-6 w-full uppercase'}
            >
              {busy ? 'Procesando…' : buttonText} <ArrowRight size={15} />
            </button>
          </div>
        </aside>
      </div>
      <div
        className={`${recoveryRequired ? 'hidden ' : ''}fixed inset-x-0 bottom-0 z-40 border-t border-[#e5dace] bg-white px-6 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] md:hidden`}
      >
        <div className="flex justify-between gap-4 text-[12px]">
          <strong>Total estadía · {total ?? 'A confirmar'}</strong>
          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="font-semibold underline underline-offset-4"
          >
            Ver resumen
          </button>
        </div>
        <button
          type={step === 'PAYMENT' ? 'button' : 'submit'}
          form={
            step === 'DATES'
              ? 'booking-step-form'
              : step === 'CONTACT'
                ? 'booking-contact-form'
                : step === 'POLICIES'
                  ? 'booking-policies-form'
                  : undefined
          }
          disabled={
            blocked || (step === 'DATES' && !unitId) || (step === 'POLICIES' && !policyReady)
          }
          onClick={step === 'PAYMENT' ? next : undefined}
          className="primary-button mt-3 w-full uppercase"
        >
          {busy ? 'Procesando…' : buttonText} <ArrowRight size={15} />
        </button>
      </div>
      {summaryOpen && (
        <div
          className="fixed inset-0 z-[75] overflow-y-auto bg-cream p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Resumen de reserva"
        >
          <div className="flex items-center justify-between">
            <h2 className="editorial text-[28px]">Tu reserva</h2>
            <button
              className="flex h-11 w-11 items-center justify-center"
              aria-label="Cerrar resumen"
              onClick={() => setSummaryOpen(false)}
            >
              <X />
            </button>
          </div>
          <div className="relative mt-5 aspect-[1.7] overflow-hidden rounded-2xl">
            <Image
              src={`/images/${unit?.slug ?? 'cabana-1'}.jpg`}
              alt={unit?.name ?? 'Cabaña'}
              fill
              sizes="100vw"
              className="object-cover"
            />
          </div>
          <h3 className="editorial mt-6 text-[30px]">{unit?.name}</h3>
          <p className="mt-3 text-sm">
            {checkin && checkout
              ? `${formatDay(checkin)} al ${formatDay(checkout)}`
              : 'Elegí tus fechas'}
          </p>
          <p className="mt-3 text-sm">
            {nights} noches · {adults + children.length} huéspedes
          </p>
          <p className="mt-5 border-t py-5 text-base font-semibold">
            Total: {total ?? 'A confirmar'}
          </p>
          {hold && <p className="text-sm">Seña: {deposit}</p>}
          <button
            type="button"
            className="primary-button mt-8 w-full"
            onClick={() => setSummaryOpen(false)}
          >
            Volver a la reserva
          </button>
        </div>
      )}
    </div>
  );
}
