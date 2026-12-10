import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Home as HomeIcon,
  ShoppingCart,
  Search,
  User,
  Package,
  X,
  LogOut,
  LogIn,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { useCartCount } from "@/components/cart/useCartCount";
import { useTheme } from "@/hooks/useTheme";
import ThemeToggle from "@/components/ThemeToggle";
import { AuthService } from "@/components/api/services";
import { AdminAuthService } from "@/services/adminAuth";

export default function Layout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentLogo, isDark } = useTheme();
  const cartCount = useCartCount();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const loadSession = async () => {
      try {
        const currentUser = await AuthService.getCurrentUser();
        setUser(currentUser);
      } catch {
        setUser(null);
      }
      setIsAdmin(AdminAuthService.isAuthenticated());
    };
    loadSession();
  }, [location.pathname, drawerOpen]);

  const handleLogout = async () => {
    await AuthService.logout();
    setUser(null);
    setDrawerOpen(false);
    navigate("/");
  };

  const isGoogleLoginPage = location.pathname.toLowerCase() === "/googlelogin";
  const hideNavigation = isGoogleLoginPage;

  const isActive = (paths) => {
    const current = location.pathname.toLowerCase();
    return paths.some((p) => current === p.toLowerCase());
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300 flex flex-col w-full max-w-full overflow-x-hidden">
      {!hideNavigation && (
        <header
          className={`sticky top-0 z-40 backdrop-blur-md border-b transition-colors w-full ${
            isDark
              ? "bg-card/95 border-border shadow-md"
              : "bg-white/95 border-border/80 shadow-xs"
          }`}
        >
          <div className="max-w-6xl mx-auto px-4 h-16 sm:h-20 flex items-center justify-between gap-3">
            {/* Logo e Marca */}
            <Link to="/" className="flex items-center gap-3 hover:opacity-95 transition-opacity min-w-0">
              <div className="h-11 sm:h-12 aspect-[16/9] rounded-xl overflow-hidden border border-primary/25 shadow-sm shrink-0 bg-[#FDE4EC]">
                <img
                  src={currentLogo}
                  alt="Ateliê Tânia Fabrícia — Costura Criativa"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <span className="font-serif-title text-lg sm:text-xl font-bold text-primary block leading-tight truncate">
                  Tânia Fabrícia
                </span>
                <span className="text-[11px] sm:text-xs text-muted-foreground font-medium block truncate">
                  Costura Criativa
                </span>
              </div>
            </Link>

            {/* Navegação Central (Desktop) */}
            <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
              <Link
                to="/"
                className={`py-1.5 transition-colors ${
                  isActive(["/", "/home"])
                    ? "text-primary border-b-2 border-primary font-semibold"
                    : "text-foreground/80 hover:text-primary"
                }`}
              >
                Início
              </Link>
              <Link
                to="/Produtos"
                className={`py-1.5 transition-colors ${
                  isActive(["/produtos", "/menu"])
                    ? "text-primary border-b-2 border-primary font-semibold"
                    : "text-foreground/80 hover:text-primary"
                }`}
              >
                Produtos
              </Link>
            </nav>

            {/* Ações à Direita */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <ThemeToggle />

              <Link
                to="/Carrinho"
                aria-label="Carrinho de compras"
                className="relative p-2 rounded-xl hover:bg-secondary transition-colors text-foreground"
              >
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-primary text-primary-foreground text-[10px] font-bold min-w-[1.15rem] h-[1.15rem] px-1 rounded-full flex items-center justify-center shadow-sm">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </Link>

              <Link
                to="/Rastrear"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-primary/25 bg-secondary/40 hover:bg-secondary text-primary text-xs font-semibold transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Rastrear Pedido</span>
              </Link>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Menu da conta"
                className="p-2 rounded-xl border border-border hover:bg-secondary transition-colors text-foreground"
              >
                <User className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Drawer Lateral do Usuário (inspirado no site original) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-card text-card-foreground h-full shadow-2xl border-l border-border flex flex-col p-6">
            <div className="flex items-start justify-between mb-6">
              <div>
                <p className="text-xs text-muted-foreground">Olá,</p>
                <h2 className="text-lg font-bold text-foreground truncate max-w-[200px]">
                  {user?.name || user?.displayName || "Visitante"}
                </h2>
                {user?.email && (
                  <p className="text-xs text-muted-foreground truncate max-w-[210px]">
                    {user.email}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg border border-border hover:bg-secondary transition-colors"
                aria-label="Fechar menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 space-y-1.5 text-sm">
              <Link
                to="/Rastrear"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary transition-colors font-medium"
              >
                <Search className="w-4 h-4 text-primary" />
                <span>Rastrear Pedido</span>
              </Link>

              <Link
                to="/Pedidos"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary transition-colors font-medium"
              >
                <Package className="w-4 h-4 text-primary" />
                <span>Meus Pedidos</span>
              </Link>

              {user ? (
                <Link
                  to="/Perfil"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary transition-colors font-medium"
                >
                  <User className="w-4 h-4 text-primary" />
                  <span>Meu Perfil</span>
                </Link>
              ) : (
                <Link
                  to="/GoogleLogin"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary transition-colors font-medium"
                >
                  <LogIn className="w-4 h-4 text-primary" />
                  <span>Entrar / Criar Conta</span>
                </Link>
              )}

              <div className="my-4 border-t border-border" />

              <Link
                to={isAdmin ? "/admin/pedidos" : "/admin/login"}
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary transition-colors font-medium text-muted-foreground hover:text-foreground"
              >
                <ShieldCheck className="w-4 h-4 text-primary" />
                <span>{isAdmin ? "Painel Administrativo" : "Área Administrativa"}</span>
              </Link>
            </nav>

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-4 flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-destructive hover:bg-destructive/10 transition-colors text-sm font-semibold"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair</span>
              </button>
            )}
          </aside>
        </div>
      )}

      {/* Conteúdo Principal */}
      <main className="flex-1 w-full max-w-full overflow-x-hidden">
        {children}
      </main>

      {/* Rodapé Artesanal */}
      {!hideNavigation && (
        <footer className="bg-secondary/60 dark:bg-card border-t border-border py-10 px-4 pb-24 md:pb-10 mt-12">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
            <div>
              <div className="w-36 aspect-[16/9] rounded-xl overflow-hidden border border-primary/20 shadow-xs mb-3 bg-[#FDE4EC]">
                <img
                  src={currentLogo}
                  alt="Ateliê Tânia Fabrícia"
                  className="w-full h-full object-cover"
                />
              </div>
              <h3 className="font-serif-title text-lg font-bold text-primary mb-2">
                Tânia Fabrícia
              </h3>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Bordados e toalhas artesanais feitos com carinho e dedicação. Peças exclusivas criadas à mão para transformar sua casa.
              </p>
            </div>

            <div>
              <h4 className="font-bold text-primary mb-2">Links Rápidos</h4>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li>
                  <Link to="/" className="hover:text-primary transition-colors">
                    Início
                  </Link>
                </li>
                <li>
                  <Link to="/Produtos" className="hover:text-primary transition-colors">
                    Produtos
                  </Link>
                </li>
                <li>
                  <Link to="/Rastrear" className="hover:text-primary transition-colors">
                    Rastrear Pedido
                  </Link>
                </li>
                <li>
                  <Link to="/Pedidos" className="hover:text-primary transition-colors">
                    Meus Pedidos
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-primary mb-2">Contato</h4>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Entre em contato para dúvidas sobre seus pedidos, personalizações de bordados e prazos de produção.
              </p>
              <p className="text-xs text-primary font-semibold mt-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Feito à mão com amor</span>
              </p>
            </div>
          </div>
        </footer>
      )}

      {/* Barra Inferior Mobile */}
      {!hideNavigation && (
        <nav className="fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-md border-t border-border md:hidden z-40 shadow-lg">
          <div className="grid grid-cols-4 py-2 px-1">
            <Link
              to="/"
              className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium ${
                isActive(["/", "/home"]) ? "text-primary font-bold" : "text-muted-foreground"
              }`}
            >
              <HomeIcon className="w-5 h-5" />
              <span>Início</span>
            </Link>
            <Link
              to="/Produtos"
              className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium ${
                isActive(["/produtos", "/menu"]) ? "text-primary font-bold" : "text-muted-foreground"
              }`}
            >
              <Store className="w-5 h-5" />
              <span>Produtos</span>
            </Link>
            <Link
              to="/Carrinho"
              className={`relative flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium ${
                isActive(["/carrinho"]) ? "text-primary font-bold" : "text-muted-foreground"
              }`}
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 bg-primary text-primary-foreground text-[9px] font-bold px-1.5 rounded-full">
                    {cartCount}
                  </span>
                )}
              </div>
              <span>Carrinho</span>
            </Link>
            <Link
              to="/Rastrear"
              className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium ${
                isActive(["/rastrear"]) ? "text-primary font-bold" : "text-muted-foreground"
              }`}
            >
              <Search className="w-5 h-5" />
              <span>Rastrear</span>
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}
