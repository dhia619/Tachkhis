/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        status: {
          good: '#22C55E',
          moderate: '#F59E0B',
          poor: '#EF4444',
          nodata: '#94A3B8',
        },
        brand: {
          cyan: '#06B6D4',
          blue: '#3B82F6',
          indigo: '#6366F1',
        },
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(0, 0, 0, 0.25)',
        'soft-light': '0 4px 20px -2px rgba(15, 23, 42, 0.08)',
        glow: '0 0 24px -4px rgba(6, 182, 212, 0.35)',
        'glow-red': '0 0 20px -2px rgba(239, 68, 68, 0.45)',
      },
    },
  },
  plugins: [],
};
