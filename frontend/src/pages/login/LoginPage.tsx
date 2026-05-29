import { useForm } from 'react-hook-form'
import { useNavigate, Link } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { authApi } from '@/api/auth'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'

export default function LoginPage() {
  const { register, handleSubmit } = useForm<{ username: string; password: string }>()
  const setAuth = useAuthStore(s => s.setAuth)
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (data: { username: string; password: string }) => {
    setLoading(true)
    setError('')
    try {
      const res = await authApi.login(data.username, data.password) as any
      localStorage.setItem('token', res.access_token)
      const profile = await authApi.profile() as any
      setAuth(profile, res.access_token)
      navigate('/')
    } catch {
      localStorage.removeItem('token')
      setError(t('auth.login_error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-page">
      <div className="w-full max-w-sm bg-card rounded-lg shadow border border-border p-8">
        <h1 className="text-2xl font-semibold mb-2 text-text-1">OntoBase</h1>
        <p className="text-text-3 text-sm mb-6">本体知识工程平台</p>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1 text-text-2">{t('auth.username')}</label>
            <input {...register('username', { required: true })} placeholder="用户名"
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-card text-text-1" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1 text-text-2">{t('auth.password')}</label>
            <input {...register('password', { required: true })} type="password" placeholder="密码"
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-card text-text-1" />
          </div>
          {error && <p className="text-error text-sm">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-accent text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50 hover:bg-accent-hover">
            {loading ? t('common.loading') : t('auth.login')}
          </button>
        </form>
        <p className="mt-4 text-sm text-center text-text-3">
          {t('auth.no_account')} <Link to="/register" className="text-accent underline">{t('auth.register')}</Link>
        </p>
      </div>
    </div>
  )
}
