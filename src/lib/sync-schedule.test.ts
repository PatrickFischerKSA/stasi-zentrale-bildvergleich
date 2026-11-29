import {describe,it,expect} from 'vitest';
import {syncDelay} from './sync-schedule';
describe('shared storage request budget',()=>{
 it('keeps idle readers and editors within a low request budget',()=>{
  expect(86_400_000/syncDelay(false)).toBeLessThanOrEqual(1440);
  expect(86_400_000/syncDelay(true)).toBeLessThanOrEqual(2880);
 });
 it('backs off repeated failures and caps the delay',()=>{
  expect(syncDelay(true,1)).toBe(60000);
  expect(syncDelay(true,2)).toBe(120000);
  expect(syncDelay(true,10)).toBe(300000);
 });
});
