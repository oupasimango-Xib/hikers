/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        hikers: {
          navy: '#0B1320',
          surface: '#111C2E',
          border: '#1E2D44',
          gold: '#D97706',
          'gold-light': '#F59E0B',
          dark: '#0B1320',
          charcoal: '#1E293B',
          accent: '#10B981',
          danger: '#E11D48',
        },
      },
    },
  },
  plugins: [],
}
