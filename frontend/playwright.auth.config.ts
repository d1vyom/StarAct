import config from './playwright.config';
import {defineConfig} from '@playwright/test';
export default defineConfig({...config,testMatch:/(managed-auth|network-flow|marketplace-photos-auth)\.spec\.ts$/,testIgnore:[],use:{...config.use,trace:'off',screenshot:'off',video:'off'}});
