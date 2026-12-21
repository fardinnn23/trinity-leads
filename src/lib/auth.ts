import { cookies } from 'next/headers';

export const AUTH_COOKIE = 'trinity_auth';

export function isAuthenticated(): boolean {
  const expected = process.env.APP_PASSCODE || 'trinity2026';
  const token = cookies().get(AUTH_COOKIE)?.value;
  return token === expected;
}
