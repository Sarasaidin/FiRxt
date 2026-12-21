import base from './vitest.config';
import { defineConfig } from 'vitest/config';
export default defineConfig({ ...base, envDir: false,
  test: { ...base.test, exclude: ['src/lib/payment-recovery-claim.test.ts', 'src/lib/payment-recovery-claim-ownership.test.ts'] } });
