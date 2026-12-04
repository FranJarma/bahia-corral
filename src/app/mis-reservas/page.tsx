import { CalendarDays, CreditCard, MapPin, Users } from 'lucide-react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Image from 'next/image';
import Link from 'next/link';

import { GUEST_EMAIL_COOKIE } from '@/infrastructure/http/guest-cookie';
import { PUBLIC_UNITS } from '@/modules/accommodations/domain/seed-units';
import {
  getVerifiedGuestEmail,
  listEmailReservations,
} from '@/modules/guests/application/email-access';
import { getGuestReservation } from '@/modules/guests/application/reservation-otp';
import { OtpAccess } from '@/modules/guests/ui/otp-access';
import { GuestAccessLogout, ResumeGuestReservation } from '@/modules/guests/ui/reservation-actions';
import { reservationStatusLabel } from '@/modules/reservations/ui/reservation-format';
import { PublicPage } from '@/modules/shared-ui/public-page';

export const metadata: Metadata = { title: 'Mis reservas' };
export const dynamic = 'force-dynamic';
function money(cents: string) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(Number(BigInt(cents)) / 100);
}
function day(date: string) {
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
}
export default async function MyReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ referencia?: string }>;
}) {
  const reference = (await searchParams).referencia ?? '';
  const jar = await cookies();
  const emailToken = jar.get(GUEST_EMAIL_COOKIE)?.value;
  const legacyToken = jar.get('bahia_guest_access')?.value;
  const email = await getVerifiedGuestEmail(emailToken);
  const legacy =
    !email && legacyToken && reference ? await getGuestReservation(reference, legacyToken) : null;
  const reservations =
    email && emailToken ? await listEmailReservations(emailToken) : legacy ? [legacy] : [];
  const authorized = Boolean(email || legacy);
  return (
    <PublicPage>
      <section className="public-container min-h-[620px] py-12 md:py-20">
        <nav className="public-breadcrumb mb-9" aria-label="Migas de pan">
          <Link href="/">Inicio</Link>
          <span>/</span>
          <strong className="text-ink">Mis reservas</strong>
        </nav>
        <header className="mb-8 flex flex-wrap items-start justify-between gap-5">
          <div>
            <h1 className="editorial text-[38px] md:text-[50px]">Mis reservas</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
              {authorized
                ? 'Consultá tus estadías y continuá las reservas que tengas en curso.'
                : 'Accedé con tu correo para consultar o continuar una reserva, sin necesidad de crear una cuenta.'}
            </p>
          </div>
          {authorized && <GuestAccessLogout />}
        </header>
        {authorized ? (
          reservations.length ? (
            <div className="grid gap-6">
              {reservations.map((reservation) => {
                const unit = PUBLIC_UNITS.find((u) => u.name === reservation.unit_name);
                return (
                  <article
                    key={reservation.reference}
                    className="grid gap-7 rounded-2xl border border-[#e1d5c5] bg-cream-soft p-5 md:grid-cols-[220px_1fr] md:p-7"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                      <Image
                        src={'/images/' + (unit?.slug ?? 'cabana-1') + '.jpg'}
                        alt={reservation.unit_name}
                        fill
                        sizes="220px"
                        className="object-cover"
                      />
                    </div>
                    <div>
                      <p className="public-kicker">{reservationStatusLabel(reservation.status)}</p>
                      <h2 className="editorial mt-2 text-[27px]">{reservation.unit_name}</h2>
                      <div className="mt-5 grid gap-3 text-xs text-muted md:grid-cols-2">
                        <p className="flex items-center gap-2">
                          <CalendarDays size={17} />
                          Llegada: {day(reservation.checkin)}
                        </p>
                        <p className="flex items-center gap-2">
                          <CalendarDays size={17} />
                          Salida: {day(reservation.checkout)}
                        </p>
                        <p className="flex items-center gap-2">
                          <Users size={17} />
                          Estado: {reservationStatusLabel(reservation.status)}
                        </p>
                        <p className="flex items-center gap-2">
                          <CreditCard size={17} />
                          Pagos recibidos: {money(reservation.paid_cents)}
                        </p>
                      </div>
                      <p className="mt-4 text-[11px] text-muted">
                        Referencia: {reservation.reference}
                      </p>
                      {reservation.status === 'PENDING_CONFIRMATION' && email ? (
                        <ResumeGuestReservation reference={reservation.reference} />
                      ) : (
                        <Link href="/contacto" className="secondary-button mt-6">
                          Consultar por esta reserva
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="surface-card p-7">
              <h2 className="editorial text-2xl">Todavía no tenés reservas</h2>
              <p className="mt-3 text-sm leading-6 text-muted">
                Las reservas que completes con este correo aparecerán acá. Los intentos vencidos no
                ocupan un alojamiento.
              </p>
              <Link href="/alojamientos" className="primary-button mt-6">
                Ver alojamientos
              </Link>
            </div>
          )
        ) : (
          <div className="grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.8fr)]">
            <OtpAccess />
            <aside className="rounded-2xl bg-[#f0e8db] p-7">
              <MapPin size={27} strokeWidth={1.5} />
              <h2 className="editorial mt-5 text-[26px]">Tu descanso comienza acá</h2>
              <p className="mt-4 text-sm leading-7 text-muted">
                Con tu correo podés consultar tus estadías y retomar una reserva en curso. No
                necesitás recordar su referencia.
              </p>
              <Link href="/alojamientos" className="secondary-button mt-7">
                Ver alojamientos
              </Link>
            </aside>
          </div>
        )}
      </section>
    </PublicPage>
  );
}
