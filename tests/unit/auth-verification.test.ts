import type { Mock } from 'jest-mock';
jest.mock('next/headers', () => ({ headers: jest.fn(() => new Headers()) }));
jest.mock('@/lib/db', () => ({ db: { user: { findUnique: jest.fn(), create: jest.fn() } } }));
import { buildAuthOptions } from '@/lib/auth';
import { db } from '@/lib/db';

test.each([false, undefined, 'true'])('rejects Google email verification value %s before database access', async (email_verified) => {
  const signIn = buildAuthOptions().callbacks!.signIn!;
  const result = await signIn({ user:{id:'external',email:'test@example.test'}, account:{provider:'google',type:'oauth',providerAccountId:'external'}, profile:{email:'test@example.test',email_verified} } as any);
  expect(result).toBe(false);
  expect(db.user.findUnique).not.toHaveBeenCalled();
});

 test('clears deleted-account claims during JWT refresh', async () => {
  (db.user.findUnique as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue(null);
  const jwt = buildAuthOptions().callbacks!.jwt!;
  expect(await jwt({token:{id:'deleted',role:'ADMIN',trust_level:'TRUSTED'},user:undefined} as any)).toEqual({});
});
