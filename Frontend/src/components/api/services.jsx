
import { resolveImageUrl } from '@/utils/imageUtils';

// Camada base para comunicação com a API externa
const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://servidor-daniel-lanches-fboxwqyjfq-rj.a.run.app/v1';
// const API_BASE_URL = 'http://localhost:3333/v1';
let tokenPromise = null;

// Cache em memória do catálogo (TTL de 5 minutos)
const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
const catalogCache = {
  categories: null,
  categoriesAt: 0,
  categoriesInFlight: null,
  products: null,
  productsComplete: false,
  productsAt: 0,
};

export function getCachedCategories() {
  if (
    catalogCache.categories &&
    Date.now() - catalogCache.categoriesAt < CATALOG_CACHE_TTL_MS
  ) {
    return catalogCache.categories;
  }
  return null;
}

export function setCachedCategories(data) {
  catalogCache.categories = Array.isArray(data) ? data : [];
  catalogCache.categoriesAt = Date.now();
}

export function getCachedProducts() {
  if (
    catalogCache.products &&
    Date.now() - catalogCache.productsAt < CATALOG_CACHE_TTL_MS
  ) {
    return {
      items: catalogCache.products,
      isComplete: catalogCache.productsComplete,
    };
  }
  return null;
}

export function setCachedProducts(items, isComplete = false) {
  catalogCache.products = Array.isArray(items) ? items : [];
  catalogCache.productsComplete = Boolean(isComplete);
  catalogCache.productsAt = Date.now();
}

export function invalidateCatalogCache() {
  catalogCache.categories = null;
  catalogCache.categoriesAt = 0;
  catalogCache.categoriesInFlight = null;
  catalogCache.products = null;
  catalogCache.productsComplete = false;
  catalogCache.productsAt = 0;
}

// Helper para gerenciar o token JWT no localStorage
export const TokenService = {
  getToken() {
    const session = localStorage.getItem('user_session');
    if (session) {
      const user = JSON.parse(session);
      return user.token || null; // Assumindo que o token está em user.token
    }
    return null;
  },

  setToken(token) {
    // Busca a sessão atual e apenas atualiza o token
    const session = localStorage.getItem('user_session');
    let user = session ? JSON.parse(session) : {};
    user.token = token;
    localStorage.setItem('user_session', JSON.stringify(user));
  },

  clearToken() {
    const session = localStorage.getItem('user_session');
    if (session) {
      let user = JSON.parse(session);
      delete user.token;
      localStorage.setItem('user_session', JSON.stringify(user));
    }
  },

  /*
   * Função responsável por buscar um novo token na API.
  */
  async fetchAndSetNewToken() {
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          login: "ADM",
          senha: "3694",
        }),
      });

      if (!response.ok) {
        throw new Error('Falha ao obter o token JWT');
      }

      const data = await response.json();
      const newToken = data["token"];
      if (!newToken) {
        throw new Error("Token não encontrado na resposta da API");
      }

      this.setToken(newToken);
      return newToken;

    } catch (error) {
      // Limpa qualquer token inválido para tentar novamente na próxima vez
      this.clearToken();
      throw error; // Propaga o erro para a requisição original falhar
    }
  }
};

// Helper para fazer requisições
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  let token = TokenService.getToken();

  if (!token) {
    if (!tokenPromise) {
      tokenPromise = TokenService.fetchAndSetNewToken();
    }

    try {
      token = await tokenPromise;
    } finally {
      tokenPromise = null;
    }
  }

  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };


  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, config);

    // Se o token expirou, renova uma única vez usando trava compartilhada
    if (response.status === 401) {
      const failedToken = token;
      const latestToken = TokenService.getToken();
      if (latestToken && latestToken !== failedToken) {
        token = latestToken;
      } else {
        TokenService.clearToken();
        if (!tokenPromise) {
          tokenPromise = TokenService.fetchAndSetNewToken();
        }
        try {
          token = await tokenPromise;
        } finally {
          tokenPromise = null;
        }
      }
      config.headers['Authorization'] = `Bearer ${token}`;
      const newResponse = await fetch(url, config);
      return await newResponse.json();
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}

// Serviço de Produtos
export const ProductService = {
  async list(filters = {}) {
    // Se houver categoria específica, usar a rota de categoria com paginação
    if (filters.category && filters.category !== 'todos') {
      const categoryFilters = {
        limit: filters.limit,
        page: filters.page
      };
      return await CategoryService.getProductsByCategory(filters.category, categoryFilters);
    }

    // Caso contrário, usar a rota de produtos
    let queryParams = 'PRO_ESTADO=1';

    // Adicionar parâmetros de paginação
    if (filters.limit) {
      queryParams += `&limit=${filters.limit}`;
    }

    if (filters.page) {
      queryParams += `&page=${filters.page}`;
    }

    // Adicionar busca por nome
    if (filters.search) {
      queryParams += `&PRO_NOME=${encodeURIComponent(filters.search)}`;
    }

    const data = await apiRequest(`/produtos?${queryParams}`, { method: 'GET' });

    return Array.isArray(data) ? data : [];
  },

  async getById(id) {
    return await apiRequest(`/produtos/${id}`, { method: 'GET' });
  },

  async create(productData) {
    const res = await apiRequest('/produtos', {
      method: 'POST',
      body: JSON.stringify(productData),
    });
    invalidateCatalogCache();
    return res;
  },

  async update(productData) {
    const res = await apiRequest('/produtos', {
      method: 'PUT',
      body: JSON.stringify(productData),
    });
    invalidateCatalogCache();
    return res;
  },

  async delete(id) {
    const res = await apiRequest(`/produtos/${id}`, { method: 'DELETE' });
    invalidateCatalogCache();
    return res;
  },

  async getImages(id) {
    const data = await apiRequest(`/produtos/${id}/imagens`, { method: 'GET' });
    return Array.isArray(data) ? data : [];
  },
};

// Serviço de Horários de Funcionamento
export const WorkingHoursService = {
  async list() {
    return await apiRequest('/horarioFuncionamento', { method: 'GET' });
  }
};

// Serviço de Pedidos
export const OrderService = {
  async list(filters = {}) {
    const data = await apiRequest(`/pedidos/cliente/${filters.customer_id}`, { method: 'GET' });
    let orders = Array.isArray(data) ? data : [];
    return orders;
  },

  async getById(id) {
    return await apiRequest(`/pedidos/${id}`, { method: 'GET' });
  },

  async create(orderData) {
    return await apiRequest('/pedidos', {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  },

  async update(orderData) {
    return await apiRequest('/pedidos', {
      method: 'PUT',
      body: JSON.stringify(orderData),
    });
  },

  async updateStatus(id, status) {
    // Buscar pedido, atualizar status e enviar PUT
    const order = await this.getById(id);
    order.Estado = status;
    return await this.update(order);
  },

  async delete(id) {
    return await apiRequest(`/pedidos/${id}`, { method: 'DELETE' });
  },

  async trackPublic(numero, email) {
    const response = await fetch(`${API_BASE_URL}/pedidos/rastrear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        numero: String(numero || '').trim(),
        email: String(email || '').trim().toLowerCase(),
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'Pedido não encontrado. Verifique os dados informados.');
    }
    return data;
  },
};

// Serviço de Itens de Pedido
export const OrderItemService = {
  async list() {
    return await apiRequest('/pedEst', { method: 'GET' });
  },

  async getById(id) {
    return await apiRequest(`/pedEst/${id}`, { method: 'GET' });
  },

  async create(itemData) {
    return await apiRequest('/pedEst', {
      method: 'POST',
      body: JSON.stringify(itemData),
    });
  },

  async update(itemData) {
    return await apiRequest('/pedEst', {
      method: 'PUT',
      body: JSON.stringify(itemData),
    });
  },

  async delete(id) {
    return await apiRequest(`/pedEst/${id}`, { method: 'DELETE' });
  },
};

// Serviço de Autenticação
export const AuthService = {
  async criaUsuario(user) {
    return await apiRequest('/criaUsuario', {
      method: 'POST',
      body: JSON.stringify({
        nome: user.displayName,
        email: user.email,
        telefone: user.phoneNumber || '',
        endereco: user.address || '',
      }),
    });
  },

  async logout() {
    // Limpar sessão local e Firebase
    localStorage.removeItem('user_session');

    // Se Firebase estiver carregado, fazer logout
    if (window.firebase?.auth) {
      await window.firebase.auth().signOut();
    }

    return Promise.resolve();
  },

  async getCurrentUser() {
    // Buscar do localStorage
    const session = localStorage.getItem('user_session');
    if (session) {
      return JSON.parse(session);
    }
    throw new Error('Usuário não autenticado');
  },

  async updateProfile(userData) {
    const currentUser = await this.getCurrentUser();
    const updatedUser = { ...currentUser, ...userData };
    localStorage.setItem('user_session', JSON.stringify(updatedUser));
    await apiRequest('/clientes', {
      method: 'PUT',
      body: JSON.stringify({
        codigo: updatedUser.id,
        nome: updatedUser.name,
        endereco: updatedUser.address,
        telefone: updatedUser.phone,
        email: updatedUser.email
      }),
    });
    return updatedUser;
  },

  async isAuthenticated() {
    try {
      await this.getCurrentUser();
      return true;
    } catch {
      return false;
    }
  }
};

// Serviço de Adicionais
export const AdditionalService = {
  async getByCategory(categoryId) {
    try {
      return await apiRequest(`/adicionais/categoria/${categoryId}`, { method: 'GET' });
    } catch (error) {
      // Return empty array in case of error to prevent UI disruption
      // Could be extended to handle specific error cases differently
      return [];
    }
  }
};

// Serviço de Correios (API CWS - CEP e Cotação de Frete)
export const CorreiosService = {
  async buscarCep(cep) {
    const cleanCep = String(cep || '').replace(/\D/g, '');
    if (cleanCep.length !== 8) {
      throw new Error('Informe um CEP válido com 8 dígitos.');
    }
    const response = await fetch(`${API_BASE_URL}/correios/cep/${cleanCep}`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'CEP não encontrado.');
    }
    return data;
  },

  async calcularFrete(cepDestino, itens) {
    const cleanCep = String(cepDestino || '').replace(/\D/g, '');
    const response = await fetch(`${API_BASE_URL}/correios/cotacao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cep_destino: cleanCep,
        itens: (itens || []).map((i) => ({
          pro: Number(i.product_id || i.id || 0),
          quantidade: Number(i.quantity || 1),
        })),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'Não foi possível calcular o frete nos Correios agora.');
    }
    return data;
  },

  async rastrearObjeto(codigo) {
    const cleanCode = String(codigo || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) throw new Error('Informe o código de rastreio.');
    const response = await fetch(`${API_BASE_URL}/correios/rastro/${encodeURIComponent(cleanCode)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'Não foi possível consultar o rastreio nos Correios.');
    }
    return data;
  },
};

// Serviço de Mercado Pago (Checkout Pro)
export const MercadoPagoService = {
  async createPreference(pedidoCodigo, frontendUrl) {
    return await apiRequest('/mercadopago/preferencia', {
      method: 'POST',
      body: JSON.stringify({
        pedido_codigo: Number(pedidoCodigo),
        frontend_url: frontendUrl || window.location.origin,
      }),
    });
  },

  async syncPayment(paymentId) {
    return await apiRequest(`/mercadopago/consultar/${encodeURIComponent(paymentId)}`, {
      method: 'GET',
    });
  },
};

// Serviço de Categorias
export const CategoryService = {
  async list(options = {}) {
    if (!options.forceRefresh) {
      const cached = getCachedCategories();
      if (cached) return cached;
    }

    if (catalogCache.categoriesInFlight) {
      return await catalogCache.categoriesInFlight;
    }

    catalogCache.categoriesInFlight = apiRequest('/categorias', { method: 'GET' })
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setCachedCategories(list);
        return list;
      })
      .finally(() => {
        catalogCache.categoriesInFlight = null;
      });

    return await catalogCache.categoriesInFlight;
  },

  async getById(id) {
    return await apiRequest(`/categorias/${id}`, { method: 'GET' });
  },

  async getProductsByCategory(id, filters = {}) {
    let queryParams = '';

    if (filters.limit) {
      queryParams += `${queryParams ? '&' : '?'}limit=${filters.limit}`;
    }

    if (filters.page) {
      queryParams += `${queryParams ? '&' : '?'}page=${filters.page}`;
    }

    return await apiRequest(`/categorias/produtos/${id}${queryParams}`, { method: 'GET' });
  },

  async create(categoryData) {
    const res = await apiRequest('/categorias', {
      method: 'POST',
      body: JSON.stringify(categoryData),
    });
    invalidateCatalogCache();
    return res;
  },

  async update(categoryData) {
    const res = await apiRequest('/categorias', {
      method: 'PUT',
      body: JSON.stringify(categoryData),
    });
    invalidateCatalogCache();
    return res;
  },

  async delete(id) {
    const res = await apiRequest(`/categorias/${id}`, { method: 'DELETE' });
    invalidateCatalogCache();
    return res;
  },
};

// Transformadores: Converter formato da API para formato do frontend

export function transformAPIProduct(apiProduct) {
  const rawOptions = Array.isArray(apiProduct.opcoes) ? apiProduct.opcoes : [];
  const rawStock = apiProduct.estoque !== undefined && apiProduct.estoque !== null
    ? Number(apiProduct.estoque)
    : null;
  const imageUrl = apiProduct.imagem || '';
  const nome = apiProduct.nome || '';
  const descricao = apiProduct.descricao || '';

  return {
    id: apiProduct.codigo,
    name: nome,
    description: descricao,
    price: parseFloat(apiProduct.valor || 0),
    category: apiProduct.codCategoria,
    image_url: imageUrl,
    resolved_image: resolveImageUrl(imageUrl),
    search_text: `${nome} ${descricao}`.toLowerCase(),
    image_count: Number(apiProduct.qtd_imagens) || (imageUrl ? 1 : 0),
    available: apiProduct.estado,
    stock: rawStock,
    created_date: new Date().toISOString(),
    updated_date: new Date().toISOString(),
    isWeightBased: rawOptions.length > 0,
    weightOptions: rawOptions.map((option) => ({
      id: option.codigo,
      weight: option.peso,
      description: option.descricao || `Opção ${option.peso}`,
      price: parseFloat(option.valor || (apiProduct.valor * option.peso / 1000) || 0)
    })),
  };
}

export function transformAPIOrder(apiOrder) {
  const convertDate = (date) => {
    if (!date) return '';
    const data = new Date(date);
    if (isNaN(data.getTime())) return String(date);

    const opcoes = {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      timeZone: 'UTC'
    };

    return data.toLocaleDateString('pt-BR', opcoes);
  }

  const convertHour = (hora) => {
    if (!hora || isNaN(Number(hora))) return '';
    const totalMilissegundos = Math.round(Number(hora) * 86400000);
    const data = new Date(totalMilissegundos);

    const horas = String(Math.max(0, data.getUTCHours() - 4)).padStart(2, '0');
    const minutos = String(data.getUTCMinutes()).padStart(2, '0');
    const segundos = String(data.getUTCSeconds()).padStart(2, '0');

    return `${horas}:${minutos}:${segundos}`;
  }

  return {
    id: apiOrder.codigo,
    public_number: apiOrder.numero_publico || `ORD-${String(apiOrder.codigo || '').padStart(6, '0')}`,
    customer_name: apiOrder.cli_nome || '',
    customer_email: apiOrder.email || '',
    customer_phone: apiOrder.telefone || apiOrder.cpf_cnpj || '',
    delivery_address: apiOrder.end_entrega || '',
    delivery_type: apiOrder.tipo_entrega || 'RETIRADA',
    tracking_code: apiOrder.codigo_rastreio || '',
    tracking_url: apiOrder.link_rastreio || '',
    mp_preference_id: apiOrder.mp_preference_id || '',
    mp_payment_id: apiOrder.mp_payment_id || '',
    mp_status: apiOrder.mp_status || '',
    items: apiOrder.itens || [],
    subtotal: parseFloat(apiOrder.valor || 0),
    delivery_fee: parseFloat(apiOrder.taxa_entrega || 0),
    total_amount: parseFloat(apiOrder.valor || 0) + parseFloat(apiOrder.taxa_entrega || 0),
    status: apiOrder.estado || 'Aguardando Pagamento',
    payment_method: apiOrder.tipo_pgm === 3 ? 'mercadopago' : apiOrder.tipo_pgm === 0 ? 'dinheiro' : apiOrder.tipo_pgm === 1 ? 'cartao' : 'pix',
    payment_status: apiOrder.mp_status === 'approved' || apiOrder.vlr_pago > 0 ? 'aprovado' : 'pendente',
    notes: apiOrder.obs || '',
    estimated_delivery: apiOrder.tempo_previsto || null,
    created_date: convertDate(apiOrder.data),
    updated_date: convertDate(apiOrder.data),
    hour: convertHour(apiOrder.hora),
    created_by: apiOrder.cli_nome || '',
  };
}

export function transformAPICategory(apiCategory) {
  return {
    id: apiCategory.codigo,
    name: apiCategory.nome,
    slug: apiCategory.slug || '',
    description: apiCategory.descricao || '',
    status: apiCategory.estado !== undefined ? apiCategory.estado : 1,
    image: apiCategory.imagem || '',
  };
}

// Transformadores: Converter formato do frontend para formato da API

export function transformProductToAPI(product) {
  return {
    Codigo: product.id || 0,
    Nome: product.name,
    Descricao: product.description || '',
    Valor: parseFloat(product.price),
    CodCategoria: product.category,
    Imagem: product.image_url || '',
    Estado: product.available,
    Estoque: product.stock !== undefined && product.stock !== null ? Number(product.stock) : 0,
  };
}

export function transformOrderToAPI(order) {
  // Calcular tipo de pagamento (0=Dinheiro/Combinar, 1=Cartão, 2=PIX, 3=Mercado Pago)
  let tipoPgm = 3;
  if (order.payment_method === 'dinheiro') tipoPgm = 0;
  else if (order.payment_method === 'cartao') tipoPgm = 1;
  else if (order.payment_method === 'pix') tipoPgm = 2;
  else if (order.payment_method === 'mercadopago') tipoPgm = 3;

  return {
    Codigo: order.id || 0,
    Data: order.date || new Date().toISOString().split('T')[0],
    Cli: order.customer_id || 0,
    Valor: parseFloat(order.subtotal || 0),
    Obs: order.notes || '',
    Troco: 0,
    Taxa_entrega: parseFloat(order.delivery_fee || 0),
    Cli_nome: order.customer_name,
    End_entrega: order.delivery_address || '',
    Tipo_pgm: tipoPgm,
    Hora: new Date().toTimeString().split(' ')[0],
    Tempo_previsto: order.estimated_delivery ? new Date(order.estimated_delivery).toTimeString().split(' ')[0] : null,
    Cpf_cnpj: order.customer_phone || '',
    Estado: order.status || 'Aguardando Pagamento',
    Vlr_pago: order.payment_status === 'aprovado' ? parseFloat(order.total_amount) : 0,
    Numero_publico: order.public_number || '',
    Email: order.customer_email || '',
    Telefone: order.customer_phone || '',
    Tipo_entrega: order.delivery_type || 'RETIRADA',
    Codigo_rastreio: order.tracking_code || '',
    Link_rastreio: order.tracking_url || '',
    Mp_preference_id: order.mp_preference_id || '',
    Mp_payment_id: order.mp_payment_id || '',
    Mp_status: order.mp_status || '',
    Itens: (order.items || []).map(item => ({
      Pro: item.product_id,
      Nome: item.product_name,
      Quantidade: item.quantity,
      Valor: parseFloat(item.unit_price),
      Obs: item.notes || '',
      Personalizacao: item.personalization || '',
      Adicionais: (item.additionals || []).map(additional => ({
        codigo: additional.codigo,
        quantidade: additional.quantidade || 1,
        Nome: additional.nome,
        valor: additional.valor
      }))
    })),
  };
}

export function transformCategoryToAPI(category) {
  return {
    Codigo: category.id || 0,
    Nome: category.name,
    Slug: category.slug || '',
    Descricao: category.description || '',
    Estado: category.status !== undefined ? category.status : 1,
    imagem: category.image || '',
  };
}
