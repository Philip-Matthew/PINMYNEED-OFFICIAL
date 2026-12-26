/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eefaf7',
          100: '#d4f2ea',
          200: '#ace4d6',
          300: '#76cfb9',
          400: '#3eb49a',
          500: '#1d967d',
          600: '#137866',
          700: '#126053',
          800: '#124d43',
          900: '#114039',
        },
        accent: {
          50: '#fff6ed',
          100: '#ffebd4',
          500: '#f97316',
          600: '#ea580c',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        sheet: '0 -8px 30px -6px rgba(15, 23, 42, 0.14)',
        panel: '0 8px 30px -8px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
