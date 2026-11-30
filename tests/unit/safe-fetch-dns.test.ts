import type { Mock } from 'jest-mock';
jest.mock('node:dns/promises',()=>({lookup:jest.fn()}));
import { lookup } from 'node:dns/promises';
import { isPrivateNetworkAddress, publicAddressLookup } from '@/lib/security/safe-fetch';
const resolve = (all=false) => new Promise<{error:NodeJS.ErrnoException|null;address:unknown;family?:number}>(done=>publicAddressLookup('public.example',{all},(error,address,family)=>done({error,address,family})));
it('allows public publisher addresses outside the reserved 192.0.0.0/24 block',async()=>{
  for (const address of ['192.0.66.210','192.0.78.185','192.0.78.198']) {
    expect(isPrivateNetworkAddress(address)).toBe(false);
    (lookup as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue([{address,family:4}]);
    expect(await resolve()).toEqual({error:null,address,family:4});
  }
});
it('preserves reserved and private address protection',()=>{
  for (const address of ['192.0.0.0','192.0.0.170','192.0.0.255','192.0.2.1','192.168.1.1','127.0.0.1','169.254.169.254','100.64.0.1','198.18.0.1','198.51.100.1','203.0.113.1','224.0.0.1']) {
    expect(isPrivateNetworkAddress(address)).toBe(true);
  }
});
it('returns validated addresses directly to the socket callback',async()=>{
  (lookup as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue([{address:'93.184.216.34',family:4}]);
  expect(await resolve()).toEqual({error:null,address:'93.184.216.34',family:4});
  expect((await resolve(true)).address).toEqual([{address:'93.184.216.34',family:4}]);
});
it('rejects a connection-time rebound or mixed private/public answer',async()=>{
  for (const addresses of [[{address:'127.0.0.1',family:4}],[{address:'93.184.216.34',family:4},{address:'10.0.0.1',family:4}]]) {
    (lookup as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue(addresses);
    expect((await resolve()).error?.message).toMatch(/private|reserved/);
  }
});
it('fails closed on DNS errors',async()=>{
  (lookup as Mock<(...args: unknown[]) => Promise<unknown>>).mockRejectedValue(new Error('DNS unavailable'));
  expect((await resolve()).error?.message).toBe('DNS unavailable');
});
it('blocks a real fetch connection that rebinds after the preflight lookup',async()=>{
  (lookup as Mock<(...args: unknown[]) => Promise<unknown>>).mockReset().mockResolvedValueOnce([{address:'93.184.216.34',family:4}]).mockResolvedValue([{address:'127.0.0.1',family:4}]);
  const { fetchPublicHttpUrl } = await import('@/lib/security/safe-fetch');
  const error = await fetchPublicHttpUrl('http://rebind.example/',{signal:AbortSignal.timeout(2000)}).catch(error=>error);
  expect(error.cause?.message).toMatch(/private|reserved/);
  expect(lookup).toHaveBeenCalledTimes(2);
});
