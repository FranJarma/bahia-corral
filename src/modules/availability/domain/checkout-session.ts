import type { GuestContact } from '@/modules/guests/domain/guest-contact';

import type { HoldStatus } from './holds';
export type CheckoutSession = {
  holdId: string;
  quoteId: string;
  checkoutToken: string;
  expiresAt: string;
  serverTime?: string;
  totalCents: string;
  depositCents: string;
  status: Extract<HoldStatus, 'ACTIVE' | 'VERIFYING' | 'UNCERTAIN'>;
  unitId: string;
  slug: string;
  checkin: string;
  checkout: string;
  adults: number;
  childAges: number[];
  reservationId: string | null;
  reference: string | null;
  policyVersionId?: string | null;
  policyAccepted?: boolean;
  contact: (GuestContact & { email: string }) | null;
};
