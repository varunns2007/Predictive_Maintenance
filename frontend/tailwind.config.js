/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        custard: {
          50: '#FFFDF7',
          100: '#FFF9EB', // Vanilla Custard
          200: '#FDF0D1',
          300: '#FBE4B3',
        },
        sage: {
          100: '#E6ECE9',
          200: '#C8D5D1',
          300: '#9FB2AC', // Misty Sage
          400: '#7F968F',
          500: '#627972',
          800: '#2A3632',
          900: '#1A2320',
        },
        bloodstone: {
          50: '#FBF0F1',
          100: '#F4D2D6',
          400: '#A32434',
          500: '#7A1422',
          600: '#5D0D18', // Bloodstone Primary
          700: '#470810',
          800: '#320409',
          900: '#1F0205',
          950: '#160103', // Dark background
        },
      },
    },
  },
  plugins: [],
}
