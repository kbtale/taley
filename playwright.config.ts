import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command: 'npm run build && npx vite preview --port 4199 --strictPort',
		port: 4199,
		reuseExistingServer: !process.env.CI
	},
	use: {
		baseURL: 'http://localhost:4199'
	},
	testMatch: '**/*.e2e.{ts,js}'
});
