import Layout from "./Layout.jsx";
import Home from "./Home";
import Produtos from "./Produtos";
import Carrinho from "./Carrinho";
import Pedidos from "./Pedidos";
import Perfil from "./Perfil";
import GoogleLogin from "./GoogleLogin";
import RastrearPedido from "./RastrearPedido";
import PagamentoRetorno from "./PagamentoRetorno";

import AdminLogin from "./admin/AdminLogin.jsx";
import AdminPedidos from "./admin/AdminPedidos.jsx";
import AdminHistorico from "./admin/AdminHistorico.jsx";
import AdminCardapio from "./admin/AdminCardapio.jsx";
import AdminConfiguracoes from "./admin/AdminConfiguracoes.jsx";
import AdminProtectedRoute from "@/components/admin/AdminProtectedRoute";

import { BrowserRouter as Router, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import ProtectedRoute from "@/components/auth/ProtectedRoute";

function PagesContent() {
  const location = useLocation();
  const isAdminRoute = location.pathname.toLowerCase().startsWith('/admin');

  if (isAdminRoute) {
    return (
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />

        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminPedidos />
            </AdminProtectedRoute>
          }
        />

        <Route
          path="/admin/pedidos"
          element={
            <AdminProtectedRoute>
              <AdminPedidos />
            </AdminProtectedRoute>
          }
        />

        <Route
          path="/admin/historico"
          element={
            <AdminProtectedRoute>
              <AdminHistorico />
            </AdminProtectedRoute>
          }
        />

        <Route
          path="/admin/cardapio"
          element={
            <AdminProtectedRoute>
              <AdminCardapio />
            </AdminProtectedRoute>
          }
        />

        <Route
          path="/admin/produtos"
          element={
            <AdminProtectedRoute>
              <AdminCardapio />
            </AdminProtectedRoute>
          }
        />

        <Route
          path="/admin/configuracoes"
          element={
            <AdminProtectedRoute>
              <AdminConfiguracoes />
            </AdminProtectedRoute>
          }
        />

        <Route path="/admin/*" element={<Navigate to="/admin/pedidos" replace />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        {/* Rotas 100% públicas */}
        <Route path="/" element={<Home />} />
        <Route path="/Home" element={<Home />} />
        <Route path="/Produtos" element={<Produtos />} />
        <Route path="/Menu" element={<Produtos />} />
        <Route path="/Carrinho" element={<Carrinho />} />
        <Route path="/Rastrear" element={<RastrearPedido />} />
        <Route path="/pagamento/retorno" element={<PagamentoRetorno />} />
        <Route path="/GoogleLogin" element={<GoogleLogin />} />

        {/* Rotas da conta do cliente */}
        <Route
          path="/Pedidos"
          element={
            <ProtectedRoute>
              <Pedidos />
            </ProtectedRoute>
          }
        />
        <Route
          path="/Perfil"
          element={
            <ProtectedRoute>
              <Perfil />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function Pages() {
  return (
    <Router>
      <PagesContent />
    </Router>
  );
}
