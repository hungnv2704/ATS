import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        indigo: { DEFAULT: '#2A1E8F' },
        ink: '#14123A',
        electric: '#4F7CFF',
        lavender: '#E9E6FF',
        muted: '#524F7D',
        softpurple: '#DCD8FF',
        line: '#D9D5F5',
        danger: '#B3261E',
        ok: '#1B6B3A',
      },
      fontFamily: { sans: ['var(--font-be-vietnam)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
      borderRadius: { card: '20px', float: '24px', drop: '16px', field: '12px' },
      maxWidth: { page: '1160px' },
    },
  },
  plugins: [],
};
export default config;
