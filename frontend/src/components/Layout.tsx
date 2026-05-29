import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { useTranslation } from 'react-i18next'
import { LayoutDashboard, Network, FileText, Cpu, Settings, LogOut, Languages } from 'lucide-react'

export default function Layout({ children }: { children: React.ReactNode }) {
  const logout = useAuthStore(s => s.logout)
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const { lang, setLang } = useUIStore()

  const navItems = [
    { to: '/overview', icon: LayoutDashboard, label: t('nav.overview') },
    { to: '/ontologies', icon: Network, label: t('nav.ontologies') },
    { to: '/prompts', icon: FileText, label: t('nav.prompts') },
    { to: '/models', icon: Cpu, label: t('nav.models') },
    { to: '/settings', icon: Settings, label: t('nav.settings') },
  ]

  return (
    <div className="flex h-screen bg-page">
      <aside className="w-56 bg-sidebar border-r border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h1 className="font-bold text-lg text-sidebar-brand">OntoBase</h1>
          <button onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            className="p-1 rounded hover:bg-hover text-text-3 text-xs">
            {lang === 'zh' ? 'EN' : '中'}
          </button>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {navItems.map(({ to, icon: Icon, label }) => (
            <Link key={to} to={to}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors
                ${location.pathname.startsWith(to)
                  ? 'bg-nav-active text-text-nav-active'
                  : 'hover:bg-hover text-text-nav'}`}>
              <Icon size={16} /> {label}
            </Link>
          ))}
        </nav>
        <div className="p-2 border-t border-border">
          <button onClick={() => { logout(); navigate('/login') }}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-text-3 hover:bg-hover transition-colors">
            <LogOut size={16} /> {t('nav.logout')}
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto p-6">{children}</main>
    </div>
  )
}
