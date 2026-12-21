import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF7F2',
        ink: '#1F1A17',
        line: '#E8E1D9',
        muted: '#7A6F68',
        side: '#1F1A17',
        brand: {
          DEFAULT: '#C8421B',
          dark: '#A93415',
          soft: '#FBEAE4',
        },
        success: {
          DEFAULT: '#2E7D5B',
          soft: '#E6F2EC',
        },
        warn: {
          DEFAULT: '#B26A00',
          soft: '#FBF0DC',
        },
        danger: {
          DEFAULT: '#C62828',
          soft: '#FBE8E8',
        },
        info: {
          DEFAULT: '#2457A6',
          soft: '#E7EEF9',
        },
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,26,23,0.05), 0 1px 3px rgba(31,26,23,0.04)',
      },
    },
  },
  plugins: [],
};

export default config;
