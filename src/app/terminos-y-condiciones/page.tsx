import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { getDefaultTenantId } from '@/infrastructure/db/get-tenant';
import {
  getPolicyVersion,
  getPublishedPolicies,
} from '@/modules/policies/application/get-policies';
import { PublicPage } from '@/modules/shared-ui/public-page';

export const metadata: Metadata = { title: 'Términos y condiciones de reserva' };
export const dynamic = 'force-dynamic';
export default async function TermsPage({
  searchParams,
}: {
  searchParams: Promise<{ version?: string }>;
}) {
  const { version } = await searchParams;
  if (version && !z.uuid().safeParse(version).success) notFound();
  const tenantId = await getDefaultTenantId();
  const policy = version
    ? await getPolicyVersion(tenantId, version)
    : await getPublishedPolicies(tenantId);
  if (version && !policy) notFound();
  return (
    <PublicPage>
      <section className="public-container max-w-[850px] py-16 md:py-24">
        <h1 className="editorial text-[40px] md:text-[50px]">Términos y condiciones</h1>
        {policy ? (
          <>
            <p className="mt-5 text-xs text-muted">
              Publicadas el{' '}
              {new Intl.DateTimeFormat('es-AR', {
                dateStyle: 'long',
                timeZone: 'America/Argentina/Salta',
              }).format(new Date(policy.publishedAt))}
              .
            </p>
            <p className="mt-8 whitespace-pre-wrap text-sm leading-7">{policy.text}</p>
          </>
        ) : (
          <p className="mt-8 text-sm leading-7 text-muted">
            Las políticas todavía no están publicadas. Consultá las condiciones con la
            administración.
          </p>
        )}
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/contacto" className="secondary-button">
            Consultar condiciones
          </Link>
          <Link href="/arrepentimiento" className="secondary-button">
            Solicitar arrepentimiento
          </Link>
        </div>
      </section>
    </PublicPage>
  );
}
