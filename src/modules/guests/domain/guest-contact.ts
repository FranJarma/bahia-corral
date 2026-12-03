import type { GuestPersonalData } from './guest-profile';

export type GuestContact = GuestPersonalData & {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
};
export function normalizeGuestContact(contact: GuestContact) {
  const firstName = contact.firstName.trim().replace(/\s+/g, ' ');
  const lastName = contact.lastName.trim().replace(/\s+/g, ' ');
  const email = contact.email?.trim().toLowerCase() || null;
  const phone = contact.phone.trim();
  const phoneDigits = phone.replace(/\D/g, '');
  return {
    firstName,
    lastName,
    email,
    phone,
    phoneDigits,
    documentType: contact.documentType ?? null,
    documentNumber: contact.documentNumber?.trim() || null,
    address: contact.address?.trim() || null,
    nationality: contact.nationality?.trim() || null,
    province: contact.province?.trim() || null,
    country: contact.country?.trim() || null,
    identity: email
      ? 'email:' + email
      : 'contact:' + JSON.stringify([phoneDigits, firstName.toLowerCase(), lastName.toLowerCase()]),
  };
}

export function guestContactSnapshot(contact: GuestContact) {
  const clean = normalizeGuestContact(contact);
  return {
    firstName: clean.firstName,
    lastName: clean.lastName,
    email: clean.email ?? '',
    phone: clean.phone,
    documentType: clean.documentType,
    documentNumber: clean.documentNumber,
    address: clean.address,
    nationality: clean.nationality,
    province: clean.province,
    country: clean.country,
  };
}
