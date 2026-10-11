import { test,expect } from '@playwright/test';
import * as config from '../next.config.mjs';
test('isolated browser runs use their own generated Next directory',()=>{
  const buildDirectory=(config as unknown as {buildDirectory:(id?:string)=>string}).buildDirectory;
  expect(buildDirectory()).toBe('.next');
  expect(buildDirectory('11111111-1111-4111-8111-111111111111')).toBe('.next/e2e-11111111-1111-4111-8111-111111111111');
  expect(()=>buildDirectory('../outside')).toThrow();
});
