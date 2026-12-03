import { z } from 'zod';

export const POLICY_CONSENT_LABEL =
  'Leí y acepto las políticas del establecimiento, de reserva y cancelación.';
export const consentInputSchema = z.object({
  checkoutToken: z.string().min(32).max(128),
  policyVersionId: z.uuid(),
  accepted: z.literal(true),
});
export type PolicyVersion = { id: string; text: string; publishedAt: string };
export function matchesPolicyVersion(expected: string | null, accepted: string | null): boolean {
  return Boolean(expected && expected === accepted);
}

export type PolicyDraft = {
  text: string;
  revision: number;
  basedOnVersionId: string | null;
  updatedAt: string;
};
