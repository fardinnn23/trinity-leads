import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#091224',
          900: '#0F1D3A',
          800: '#16294F',
          700: '#1F3868',
        },
        gold: {
          600: '#B88922',
          500: '#D4A437',
          400: '#E5BE5C',
          100: '#FBF3DC',
        },
      },
    },
  },
  plugins: [],
};
export default config;
