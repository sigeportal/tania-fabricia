import { AdminAuthService } from './adminAuth';
import { invalidateCatalogCache } from '@/components/api/services';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://servidor-daniel-lanches-fboxwqyjfq-rj.a.run.app/v1';

async function adminFetch(endpoint, options = {}) {
  const token = AdminAuthService.getToken();

  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

  if (response.status === 401) {
    AdminAuthService.logout();
    window.location.href = '/admin/login';
    throw new Error('Sessão expirada.');
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Erro HTTP ${response.status}`);
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return await response.json();
  }
  return null;
}

export const AdminCatalogService = {
  // --- Categorias ---
  async getCategories() {
    const data = await adminFetch('/categorias', { method: 'GET' });
    return Array.isArray(data) ? data : [];
  },

  async createCategory(categoria) {
    const res = await adminFetch('/categorias', {
      method: 'POST',
      body: JSON.stringify({
        nome: categoria.nome,
        slug: categoria.slug || '',
        descricao: categoria.descricao || '',
        estado: categoria.estado !== undefined ? Number(categoria.estado) : 1,
        imagem: categoria.imagem || '',
      }),
    });
    invalidateCatalogCache();
    return res;
  },

  async updateCategory(categoria) {
    const res = await adminFetch('/categorias', {
      method: 'PUT',
      body: JSON.stringify({
        codigo: Number(categoria.codigo),
        nome: categoria.nome,
        slug: categoria.slug || '',
        descricao: categoria.descricao || '',
        estado: categoria.estado !== undefined ? Number(categoria.estado) : 1,
        imagem: categoria.imagem || '',
      }),
    });
    invalidateCatalogCache();
    return res;
  },

  async deleteCategory(id) {
    const res = await adminFetch(`/categorias/${id}`, { method: 'DELETE' });
    invalidateCatalogCache();
    return res;
  },

  // --- Produtos ---
  async getProducts() {
    const data = await adminFetch('/produtos?limit=200', { method: 'GET' });
    return Array.isArray(data) ? data : [];
  },

  async createProduct(produto) {
    const res = await adminFetch('/produtos', {
      method: 'POST',
      body: JSON.stringify({
        nome: produto.nome,
        valor: Number(produto.valor) || 0,
        imagem: produto.imagem || '',
        codCategoria: Number(produto.codCategoria) || 1,
        descricao: produto.descricao || '',
        estado: produto.estado !== undefined ? Number(produto.estado) : 1,
        estoque: produto.estoque !== undefined ? Number(produto.estoque) : 0,
        peso_g: Number(produto.peso_g) || 300,
        comprimento_cm: Number(produto.comprimento_cm) || 20,
        largura_cm: Number(produto.largura_cm) || 15,
        altura_cm: Number(produto.altura_cm) || 6,
      }),
    });
    invalidateCatalogCache();
    return res;
  },

  async updateProduct(produto) {
    const res = await adminFetch('/produtos', {
      method: 'PUT',
      body: JSON.stringify({
        codigo: Number(produto.codigo),
        nome: produto.nome,
        valor: Number(produto.valor) || 0,
        imagem: produto.imagem || '',
        codCategoria: Number(produto.codCategoria) || 1,
        descricao: produto.descricao || '',
        estado: produto.estado !== undefined ? Number(produto.estado) : 1,
        estoque: produto.estoque !== undefined ? Number(produto.estoque) : 0,
        peso_g: Number(produto.peso_g) || 300,
        comprimento_cm: Number(produto.comprimento_cm) || 20,
        largura_cm: Number(produto.largura_cm) || 15,
        altura_cm: Number(produto.altura_cm) || 6,
      }),
    });
    invalidateCatalogCache();
    return res;
  },

  async deleteProduct(id) {
    const res = await adminFetch(`/produtos/${id}`, { method: 'DELETE' });
    invalidateCatalogCache();
    return res;
  },

  async getProductImages(productId) {
    try {
      const data = await adminFetch(`/produtos/${productId}/imagens`, { method: 'GET' });
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async saveProductImages(productId, imagens) {
    const res = await adminFetch(`/produtos/${productId}/imagens`, {
      method: 'PUT',
      body: JSON.stringify({ imagens: Array.isArray(imagens) ? imagens.slice(0, 6) : [] }),
    });
    invalidateCatalogCache();
    return res;
  },

  // --- Horários de Funcionamento ---
  async getOperatingHours() {
    try {
      const data = await adminFetch('/horarioFuncionamento', { method: 'GET' });
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async updateOperatingHour(item) {
    return await adminFetch('/horarioFuncionamento', {
      method: 'PUT',
      body: JSON.stringify({
        codigo: item.codigo,
        dia: item.dia,
        inicio: item.inicio,
        fim: item.fim,
        funcionaInt: item.funciona ? 1 : 0,
      }),
    });
  },
};
