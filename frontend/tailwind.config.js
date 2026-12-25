
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#192B3A',
        paper: '#F5F4EF',
        line: '#E8E5DC',

        // Primary interface colour: BLUE
        accent: {
          DEFAULT: '#7584D8',
          dark: '#5968BC',
          soft: '#ECEEFA',
        },

        // Sidebar and navigation
        navy: '#101C2C',

        muted: '#7B858C',

        // AI features and highlights
        indigo: {
          DEFAULT: '#7584D8',
          dark: '#5968BC',
          soft: '#ECEEFA',
        },

        // Small decorative accents
        gold: {
          DEFAULT: '#D9A45B',
          dark: '#B98743',
          soft: '#F7EFDF',
        },

        // Success indicators only, NOT primary buttons
        emerald: {
          DEFAULT: '#16A085',
          dark: '#106B57',
          soft: '#E4F2ED',
        },
      },

      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
      },

      boxShadow: {
        soft: '0 4px 20px rgba(16, 28, 44, 0.05)',
        card: '0 8px 28px rgba(16, 28, 44, 0.06)',
        floating: '0 16px 40px rgba(16, 28, 44, 0.10)',
      },

      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
}
