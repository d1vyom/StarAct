import { defineConfig } from '@playwright/test';

// Server-only modules must resolve the same condition used by the Next server.
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --conditions=react-server`;
export default defineConfig({ testDir: './tests', workers: 1, reporter: 'list' });
