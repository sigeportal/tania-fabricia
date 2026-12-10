import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { AdminAuthService } from '@/services/adminAuth';
import { useTheme } from '@/hooks/useTheme';
import ThemeToggle from '@/components/ThemeToggle';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { currentLogo, isDark } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Por favor preencha todos os campos.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await AdminAuthService.login(username.trim(), password.trim());
      navigate('/admin/pedidos', { replace: true });
    } catch (err) {
      setError(err.message || 'Falha ao autenticar. Verifique seus dados.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-4 transition-colors duration-300 relative">
      {/* Botão de Tema no Canto Superior */}
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md">
        {/* Card de Login */}
        <div className="bg-card text-card-foreground border border-border rounded-3xl shadow-2xl overflow-hidden transition-colors">
          {/* Header estilizado Tânia Fabrícia */}
          <div
            className={`p-8 text-center text-white relative transition-colors duration-300 ${
              isDark
                ? 'bg-gradient-to-br from-[#2B1523] via-[#3D1A2F] to-[#1E1420] border-b border-primary/25'
                : 'bg-gradient-to-br from-[#D81B60] via-[#C2185B] to-[#981B4C]'
            }`}
          >
            <div className="w-48 sm:w-52 aspect-[16/9] rounded-2xl bg-white p-1 mx-auto mb-3.5 shadow-xl border-2 border-white/50 overflow-hidden flex items-center justify-center">
              <img src={currentLogo} alt="Ateliê Tânia Fabrícia" className="w-full h-full object-cover rounded-xl" />
            </div>
            <h2 className="text-2xl font-black tracking-tight font-serif-title">Tânia Fabrícia</h2>
            <p className="text-xs uppercase font-bold tracking-widest text-white/90 mt-1">
              Costura Criativa • Painel Administrativo
            </p>
          </div>

          {/* Formulário */}
          <form onSubmit={handleSubmit} className="p-8 space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground tracking-wider block">
                Nome de Usuário
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Digite seu usuário"
                  autoComplete="username"
                  disabled={isLoading}
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all disabled:opacity-50"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground tracking-wider block">
                Senha de Acesso
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={isLoading}
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all disabled:opacity-50"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Autenticando...</span>
                </>
              ) : (
                <>
                  <span>ACESSAR PAINEL</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="pt-2 text-center text-xs text-muted-foreground">
              <span>Ambiente administrativo exclusivo do Ateliê Tânia Fabrícia.</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
