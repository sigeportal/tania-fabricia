import { AdminAuthService } from './adminAuth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://servidor-daniel-lanches-fboxwqyjfq-rj.a.run.app/v1';

async function adminRequest(endpoint, options = {}) {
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
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Erro na requisição: HTTP ${response.status}`);
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return await response.json();
  }
  return null;
}

export const STATUS_PEDIDO = {
  AGUARDANDO_PAGAMENTO: 0,
  PAGO: 1,
  EM_PRODUCAO: 2,
  ENVIADO: 3,
  ENTREGUE: 4,
  CANCELADO: 5,
  // Aliases legados
  PENDENTE: 0,
  EM_PREPARO: 2,
  SAIU_ENTREGA: 3,
};

export const STATUS_CONFIG = {
  0: {
    id: 0,
    apiValue: 'Aguardando Pagamento',
    label: 'Aguardando Pagamento',
    description: 'Pedido criado, aguardando confirmação do pagamento',
    badgeClass: 'bg-amber-500/10 text-amber-600 border-amber-500/30',
    color: '#f59e0b',
    nextAction: 'Confirmar Pagamento',
    nextStatus: 1,
  },
  1: {
    id: 1,
    apiValue: 'Pago',
    label: 'Pago',
    description: 'Pagamento confirmado',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30',
    color: '#10b981',
    nextAction: 'Iniciar Produção',
    nextStatus: 2,
  },
  2: {
    id: 2,
    apiValue: 'Em Produção',
    label: 'Em Produção',
    description: 'No ateliê (costura e bordado)',
    badgeClass: 'bg-blue-500/10 text-blue-600 border-blue-500/30',
    color: '#3b82f6',
    nextAction: 'Marcar como Enviado',
    nextStatus: 3,
  },
  3: {
    id: 3,
    apiValue: 'Enviado',
    label: 'Enviado',
    description: 'Despachado / disponível para retirada',
    badgeClass: 'bg-purple-500/10 text-purple-600 border-purple-500/30',
    color: '#a855f7',
    nextAction: 'Marcar como Entregue',
    nextStatus: 4,
  },
  4: {
    id: 4,
    apiValue: 'Entregue',
    label: 'Entregue',
    description: 'Pedido concluído com sucesso',
    badgeClass: 'bg-teal-500/10 text-teal-600 border-teal-500/30',
    color: '#14b8a6',
    nextAction: null,
    nextStatus: null,
  },
  5: {
    id: 5,
    apiValue: 'Cancelado',
    label: 'Cancelado',
    description: 'Pedido cancelado',
    badgeClass: 'bg-rose-500/10 text-rose-600 border-rose-500/30',
    color: '#e11d48',
    nextAction: null,
    nextStatus: null,
  },
};

export function parseOrderStatus(statusRaw) {
  if (typeof statusRaw === 'number' && STATUS_CONFIG[statusRaw]) return statusRaw;
  if (!statusRaw) return 0;
  const parsed = parseInt(statusRaw, 10);
  if (!isNaN(parsed) && STATUS_CONFIG[parsed]) return parsed;

  const lower = String(statusRaw).toLowerCase();
  if (lower.includes('cancel')) return 5;
  if (lower.includes('entregue') || lower.includes('conclu')) return 4;
  if (lower.includes('enviad') || lower.includes('saiu') || lower.includes('entrega')) return 3;
  if (lower.includes('produ') || lower.includes('preparo') || lower.includes('bord')) return 2;
  if (lower.includes('pago') || lower.includes('aprovad')) return 1;
  return 0;
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
}

export function formatPaymentMethod(type) {
  switch (Number(type)) {
    case 0:
      return 'A combinar / Dinheiro';
    case 1:
      return 'Cartão';
    case 2:
      return 'PIX';
    case 3:
      return 'Mercado Pago';
    default:
      return 'Mercado Pago';
  }
}

export function formatDeliveryType(type) {
  const upper = String(type || '').toUpperCase();
  if (upper === 'RETIRADA') return 'Retirada no Ateliê';
  if (upper === 'LOCAL') return 'Entrega Local';
  if (upper === 'CORREIOS_PAC') return 'Correios — PAC';
  if (upper === 'CORREIOS_SEDEX') return 'Correios — SEDEX';
  if (upper.startsWith('CORREIOS_')) return `Correios — ${upper.replace('CORREIOS_', '')}`;
  if (upper === 'CORREIOS') return 'Envio via Correios / Transportadora';
  return type || 'Retirada no Ateliê';
}

export function formatMotoboyMessage(pedido) {
  const numero = pedido.numero_publico || `#${pedido.codigo}`;
  const cliente = pedido.cli_nome || 'Cliente';
  const endereco = pedido.end_entrega || 'Retirada no Ateliê';
  const valor = Number(pedido.valor) || 0;
  const taxaEntrega = Number(pedido.taxa_entrega) || 0;
  const valorTotal = valor + taxaEntrega;
  const metodoPagamento = formatPaymentMethod(pedido.tipo_pgm);
  const obs = pedido.obs?.trim() || 'Nenhuma';
  const rastreio = pedido.codigo_rastreio ? `\n*Rastreio:* ${pedido.codigo_rastreio}` : '';

  return `*ATELIÊ TÂNIA FABRÍCIA — RESUMO DO PEDIDO* ✨
-----------------------------------
*Pedido:* ${numero}
*Cliente:* ${cliente}
*Entrega:* ${formatDeliveryType(pedido.tipo_entrega)}
*Endereço:* ${endereco}${rastreio}
-----------------------------------
*Total:* ${formatCurrency(valorTotal)}
*Pagamento:* ${metodoPagamento}
*Observações:* ${obs}
-----------------------------------`;
}

export const AdminOrdersService = {
  async fetchOrders() {
    const data = await adminRequest('/pedidos?limit=200', { method: 'GET' });
    const orders = Array.isArray(data) ? data : [];
    return orders.map((order) => ({
      ...order,
      normalizedStatus: parseOrderStatus(order.estado),
    }));
  },

  buildOrderPayload(pedido, overrides = {}) {
    return {
      codigo: pedido.codigo,
      data: pedido.data,
      hora: pedido.hora,
      valor: pedido.valor,
      vlr_pago: pedido.vlr_pago,
      estado: pedido.estado,
      troco: pedido.troco || 0,
      end_entrega: pedido.end_entrega || '',
      tipo_pgm: pedido.tipo_pgm,
      tempo_previsto: pedido.tempo_previsto,
      obs: pedido.obs || '',
      cli: pedido.cli || 0,
      cli_nome: pedido.cli_nome || '',
      cpf_cnpj: pedido.cpf_cnpj || '',
      taxa_entrega: pedido.taxa_entrega || 0,
      numero_publico: pedido.numero_publico || '',
      email: pedido.email || '',
      telefone: pedido.telefone || '',
      tipo_entrega: pedido.tipo_entrega || 'RETIRADA',
      codigo_rastreio: pedido.codigo_rastreio || '',
      link_rastreio: pedido.link_rastreio || '',
      mp_preference_id: pedido.mp_preference_id || '',
      mp_payment_id: pedido.mp_payment_id || '',
      mp_status: pedido.mp_status || '',
      ...overrides,
    };
  },

  async updateStatus(pedido, newStatus) {
    const statusId = parseOrderStatus(newStatus);
    const statusLabel = STATUS_CONFIG[statusId]?.apiValue || String(newStatus);
    const payload = this.buildOrderPayload(pedido, { estado: statusLabel });

    return await adminRequest('/pedidos', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async updateTracking(pedido, codigoRastreio, linkRastreio) {
    const payload = this.buildOrderPayload(pedido, {
      codigo_rastreio: codigoRastreio || '',
      link_rastreio: linkRastreio || '',
    });

    return await adminRequest('/pedidos', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async fetchMotoboy(id = 1) {
    try {
      const data = await adminRequest(`/entregador/${id}`, { method: 'GET' });
      return data;
    } catch (e) {
      console.warn('Não foi possível carregar entregador padrão:', e);
      return null;
    }
  },

  async sendMotoboyNotification(pedido, motoboyPhone) {
    const message = formatMotoboyMessage(pedido);

    if (motoboyPhone) {
      // Limpa caracteres especiais do telefone
      const cleanPhone = String(motoboyPhone).replace(/\D/g, '');
      const fullPhone = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;

      // Tenta enviar via gateway se disponível ou gera URL do WhatsApp Web
      try {
        await fetch('https://api-chat.portalsoft.net.br/api/messages/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer portal3694',
          },
          body: JSON.stringify({
            number: fullPhone,
            body: message,
          }),
        });
        return { success: true, method: 'api' };
      } catch (err) {
        console.warn('Falha na API direta do WhatsApp, abrindo fallback link:', err);
        const waUrl = `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
        window.open(waUrl, '_blank');
        return { success: true, method: 'link' };
      }
    } else {
      // Se não houver telefone configurado, abre WhatsApp para escolher contato
      const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
      window.open(waUrl, '_blank');
      return { success: true, method: 'link' };
    }
  },

  async fetchWorkingHours() {
    try {
      const data = await adminRequest('/funcionamento', { method: 'GET' });
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },
};
