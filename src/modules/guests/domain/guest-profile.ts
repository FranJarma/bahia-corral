import { z } from 'zod';

export const documentTypes = ['DNI', 'PASSPORT', 'OTHER'] as const;
const text = (maximum: number) => z.string().trim().min(1, 'Completá este dato').max(maximum);
export const guestProfileSchema = z.object({
  firstName: text(100),
  lastName: text(100),
  phone: z.string().trim().min(6).max(40),
  email: z.union([z.email(), z.literal('')]).optional(),
  documentType: z.enum(documentTypes),
  documentNumber: text(40),
  address: text(240),
  nationality: text(100),
  province: text(100),
  country: text(100),
});
export type GuestProfileInput = z.infer<typeof guestProfileSchema>;
export type GuestPersonalData = {
  documentType?: (typeof documentTypes)[number] | null;
  documentNumber?: string | null;
  address?: string | null;
  nationality?: string | null;
  province?: string | null;
  country?: string | null;
};
const optionalText = (maximum: number) => z.string().trim().max(maximum).nullable().optional();
export const editableGuestSchema = guestProfileSchema.extend({
  documentType: z
    .union([z.enum(documentTypes), z.literal('')])
    .nullable()
    .optional()
    .transform((value) => value || null),
  documentNumber: optionalText(40),
  address: optionalText(240),
  nationality: optionalText(100),
  province: optionalText(100),
  country: optionalText(100),
});
export const occupantInputSchema = z.object({
  kind: z.enum(['ADULT', 'CHILD']),
  role: z.enum(['BOOKER', 'COMPANION']),
  profile: editableGuestSchema.extend({
    phone: optionalText(40),
    email: z
      .union([z.email(), z.literal('')])
      .nullable()
      .optional(),
  }),
});
export type OccupantInput = z.infer<typeof occupantInputSchema>;
export type OccupantSnapshot = {
  id: string;
  kind: OccupantInput['kind'];
  role: OccupantInput['role'];
  profile: {
    firstName: string;
    lastName: string;
    phone: string | null;
    email: string | null;
    documentType: (typeof documentTypes)[number] | null;
    documentNumber: string | null;
    address: string | null;
    nationality: string | null;
    province: string | null;
    country: string | null;
  };
};
export type ReservationGuestData = {
  revision: number;
  booker: OccupantSnapshot['profile'] | null;
  occupants: OccupantSnapshot[];
  adults: number;
  children: number;
};
