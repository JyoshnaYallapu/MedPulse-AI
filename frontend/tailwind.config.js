/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce5f2',
          200: '#bed0e8',
          300: '#92b0da',
          400: '#5f87c5',
          500: '#3b67b0',
          600: '#294f93',
          700: '#224077',
          800: '#1e3662',
          900: '#0f1f3d',
          950: '#081226',
        },
      },
      boxShadow: {
        soft: '0 1px 3px 0 rgba(15, 31, 61, 0.06), 0 1px 2px -1px rgba(15, 31, 61, 0.04)',
        card: '0 4px 20px -2px rgba(15, 31, 61, 0.06)',
      },
    },
  },
  plugins: [],
}
