/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        agri: {
          50: '#f0f7f2',
          100: '#dceee0',
          200: '#badcc3',
          300: '#8cc39d',
          400: '#5ba273',
          500: '#398454',
          600: '#276940',
          700: '#1f5434',
          800: '#1b432b',
          900: '#163724',
          950: '#0c1f14',
        },
        earth: {
          50: '#faf8f5',
          100: '#f2ede4',
          200: '#e4d9c8',
          300: '#d1be9f',
          400: '#bb9e74',
          500: '#a68354',
          600: '#8d6b43',
          700: '#725537',
          800: '#5d4630',
          900: '#4e3b2a',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.06)',
        'card-hover': '0 4px 12px -2px rgba(22, 55, 36, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.05)',
      },
    },
  },
  plugins: [],
};

