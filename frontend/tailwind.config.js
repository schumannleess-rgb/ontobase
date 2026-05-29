/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        page: 'var(--bg-page)',
        card: 'var(--bg-card)',
        sidebar: 'var(--bg-sidebar)',
        'nav-active': 'var(--bg-nav-active)',
        hover: 'var(--bg-hover)',
        border: 'var(--border-color)',
        'border-subtle': 'var(--border-subtle)',
        'text-1': 'var(--text-1)',
        'text-2': 'var(--text-2)',
        'text-3': 'var(--text-3)',
        'text-4': 'var(--text-4)',
        'text-nav': 'var(--text-nav)',
        'text-nav-active': 'var(--text-nav-active)',
        'sidebar-brand': 'var(--text-sidebar-brand)',
        accent: 'var(--accent)',
        'accent-light': 'var(--accent-light)',
        'accent-hover': 'var(--accent-hover)',
        success: 'var(--success)',
        'success-light': 'var(--success-light)',
        warning: 'var(--warning)',
        'warning-light': 'var(--warning-light)',
        error: 'var(--error)',
        'error-light': 'var(--error-light)',
      },
    },
  },
  plugins: [],
}
