/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Fredoka"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '15%': { transform: 'translate3d(-7px, 3px, 0) rotate(-0.8deg)' },
          '30%': { transform: 'translate3d(7px, -4px, 0) rotate(0.8deg)' },
          '45%': { transform: 'translate3d(-5px, -2px, 0) rotate(-0.5deg)' },
          '60%': { transform: 'translate3d(5px, 3px, 0) rotate(0.5deg)' },
          '75%': { transform: 'translate3d(-3px, 1px, 0)' },
        },
        cardSlam: {
          '0%': { transform: 'translateY(80px) scale(0.75) rotate(-12deg)', opacity: '0.3' },
          '65%': { transform: 'translateY(-4px) scale(1.06) rotate(2deg)', opacity: '1' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        floatToast: {
          '0%': { transform: 'translateY(14px) scale(0.85)', opacity: '0' },
          '20%': { transform: 'translateY(0) scale(1.05)', opacity: '1' },
          '80%': { transform: 'translateY(-4px) scale(1)', opacity: '1' },
          '100%': { transform: 'translateY(-16px) scale(0.95)', opacity: '0' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.65', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.06)' },
        },
      },
      animation: {
        shake: 'shake 0.45s cubic-bezier(.36,.07,.19,.97) both',
        'card-slam': 'cardSlam 0.34s cubic-bezier(0.22, 1, 0.36, 1) both',
        'float-toast': 'floatToast 1.7s ease-out forwards',
        'pulse-glow': 'pulseGlow 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
