export const GUEST_EMAIL_COOKIE = 'bahia_guest_session';
export const guestEmailCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 24 * 60 * 60,
};
