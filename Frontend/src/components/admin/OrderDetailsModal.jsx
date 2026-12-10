import React, { useState, useEffect } from 'react';
import {
  X,
  Printer,
  Send,
  MapPin,
  Clock,
  CreditCard,
  User,
  CheckCircle2,
  Package,
  Truck,
  Sparkles,
  Mail,
  Phone,
  Save,
  XCircle,
  BadgeCheck,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { CorreiosService } from '@/components/api/services';
import {
  AdminOrdersService,
  formatCurrency,
  formatPaymentMethod,
  formatDeliveryType,
  STATUS_CONFIG,
  STATUS_PEDIDO,
} from '@/services/adminOrders';

function formatSroDate(rawDate) {
  if (!rawDate) return '';
  try {
    const dt = new Date(rawDate);
    if (isNaN(dt.getTime())) return String(rawDate);
    return dt.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(rawDate);
  }
}

export default function OrderDetailsModal({
  pedido,
  isOpen,
  onClose,
  onUpdateStatus,
  onOpenReceipt,
  onNotifyMotoboy,
}) {
  const [trackingCode, setTrackingCode] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [savingTracking, setSavingTracking] = useState(false);
  const [trackingSaved, setTrackingSaved] = useState(false);
  const [loadingSro, setLoadingSro] = useState(false);
  const [sroResult, setSroResult] = useState(null);
  const [sroError, setSroError] = useState('');

  useEffect(() => {
    if (pedido) {
      setTrackingCode(pedido.codigo_rastreio || '');
      setTrackingUrl(pedido.link_rastreio || '');
      setTrackingSaved(false);
      setSroResult(null);
      setSroError('');
    }
  }, [pedido]);

  if (!isOpen || !pedido) return null;

  const currentStatus = pedido.normalizedStatus ?? 0;
  const statusCfg = STATUS_CONFIG[currentStatus] || STATUS_CONFIG[0];

  const valorItens = Number(pedido.valor) || 0;
  const taxaEntrega = Number(pedido.taxa_entrega) || 0;
  const totalGeral = valorItens + taxaEntrega;
  const metodoPagamento = formatPaymentMethod(pedido.tipo_pgm);
  const numeroPublico = pedido.numero_publico || `#${pedido.codigo}`;

  const handleSaveTracking = async (markAsSent = false) => {
    try {
      setSavingTracking(true);
      await AdminOrdersService.updateTracking(pedido, trackingCode.trim(), trackingUrl.trim());
      if (markAsSent && currentStatus < STATUS_PEDIDO.ENVIADO && onUpdateStatus) {
        await onUpdateStatus(pedido, STATUS_PEDIDO.ENVIADO);
      }
      setTrackingSaved(true);
      setTimeout(() => setTrackingSaved(false), 3000);
    } catch (err) {
      alert(`Erro ao salvar código de rastreio: ${err.message}`);
    } finally {
      setSavingTracking(false);
    }
  };

  const handleConsultarSro = async () => {
    const cleanCode = trackingCode.trim();
    if (cleanCode.length < 8) return;
    try {
      setLoadingSro(true);
      setSroError('');
      setSroResult(null);
      const data = await CorreiosService.rastrearObjeto(cleanCode);
      setSroResult(data);
    } catch (err) {
      setSroError(err?.message || 'Não foi possível consultar o SRO nos Correios.');
    } finally {
      setLoadingSro(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-extrabold text-lg sm:text-xl tracking-tight">
              Pedido {numeroPublico}
            </span>
            <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${statusCfg.badgeClass}`}>
              {statusCfg.label}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Dados do Cliente e Entrega */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-border bg-muted/10 space-y-1.5">
              <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                <User className="w-4 h-4" />
                <span>Cliente</span>
              </div>
              <p className="font-bold text-base">{pedido.cli_nome || 'Cliente não identificado'}</p>
              {pedido.email && (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> {pedido.email}
                </p>
              )}
              {(pedido.telefone || pedido.cpf_cnpj) && (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" /> {pedido.telefone || pedido.cpf_cnpj}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-border bg-muted/10 space-y-1.5">
              <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                <MapPin className="w-4 h-4" />
                <span>{formatDeliveryType(pedido.tipo_entrega)}</span>
              </div>
              <p className="text-sm font-medium">{pedido.end_entrega || 'Retirada no Ateliê'}</p>
            </div>
          </div>

          {/* Itens do Pedido */}
          <div className="space-y-3">
            <h4 className="font-bold text-sm uppercase text-muted-foreground tracking-wider">
              Peças do Pedido ({pedido.itens?.length || 0})
            </h4>
            <div className="divide-y divide-border rounded-xl border border-border bg-card overflow-hidden">
              {pedido.itens && pedido.itens.length > 0 ? (
                pedido.itens.map((item, idx) => (
                  <div key={idx} className="p-3.5 space-y-1.5 hover:bg-muted/20 transition-colors">
                    <div className="flex justify-between items-start font-medium text-sm">
                      <span className="font-bold text-primary">
                        {item.quantidade}x <span className="text-foreground">{item.nome}</span>
                      </span>
                      <span className="font-semibold">{formatCurrency(item.valor * item.quantidade)}</span>
                    </div>

                    {item.personalizacao && (
                      <p className="text-xs text-primary bg-secondary/70 py-1 px-2.5 rounded-lg inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          <strong>Personalização:</strong> {item.personalizacao}
                        </span>
                      </p>
                    )}

                    {item.obs && (
                      <p className="pl-3 text-xs italic text-amber-600 bg-amber-500/5 py-0.5 px-1.5 rounded mt-1">
                        Obs: {item.obs}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  Nenhum item discriminado neste pedido.
                </div>
              )}
            </div>
          </div>

          {/* Observações Gerais */}
          {pedido.obs && (
            <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-400">
              <span className="font-bold text-xs uppercase tracking-wide block mb-1">
                Observações do Cliente:
              </span>
              <p className="text-sm italic">{pedido.obs}</p>
            </div>
          )}

          {/* Rastreamento (Correios / Transportadora) */}
          <div className="p-4 rounded-xl border border-border bg-muted/15 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-primary" />
                Rastreamento (Correios / Transportadora)
              </h4>
              {trackingSaved && (
                <span className="text-xs font-semibold text-emerald-600">Salvo!</span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Código de rastreio (ex: AA123456789BR)"
                className="w-full px-3 py-2 text-xs rounded-xl border border-input bg-background"
              />
              <input
                type="url"
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                placeholder="Link de rastreio (opcional)"
                className="w-full px-3 py-2 text-xs rounded-xl border border-input bg-background"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveTracking(false)}
                disabled={savingTracking}
                className="px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-primary font-bold text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingTracking ? 'Salvando...' : 'Salvar Rastreio'}
              </button>

              {currentStatus < STATUS_PEDIDO.ENVIADO && (
                <button
                  type="button"
                  onClick={() => handleSaveTracking(true)}
                  disabled={savingTracking || trackingCode.trim().length < 4}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Truck className="w-3.5 h-3.5" />
                  Salvar e Marcar como Enviado
                </button>
              )}

              <button
                type="button"
                onClick={handleConsultarSro}
                disabled={loadingSro || trackingCode.trim().length < 8}
                className="px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {loadingSro ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-primary" />
                )}
                {loadingSro ? 'Consultando...' : 'Consultar SRO Correios'}
              </button>
            </div>

            {sroError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5">
                {sroError}
              </p>
            )}

            {sroResult && (
              <div className="p-3 rounded-xl bg-card border border-border space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-foreground">
                    Retorno SRO: {sroResult.codigo}
                  </span>
                  {sroResult.entregue && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-bold text-[11px]">
                      Entregue pelos Correios
                    </span>
                  )}
                </div>

                {Array.isArray(sroResult.eventos) && sroResult.eventos.length > 0 ? (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {sroResult.eventos.slice(0, 5).map((ev, idx) => (
                      <div key={idx} className="p-2 rounded-lg bg-muted/40 border border-border/60">
                        <div className="flex justify-between gap-2 font-semibold">
                          <span>{ev.descricao}</span>
                          {ev.data_hora && (
                            <span className="text-[10px] text-muted-foreground shrink-0">
                              {formatSroDate(ev.data_hora)}
                            </span>
                          )}
                        </div>
                        {(ev.local || ev.destino) && (
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {ev.local}
                            {ev.destino ? ` → ${ev.destino}` : ''}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    {sroResult.mensagem || 'Nenhum evento registrado para este código ainda.'}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Resumo Financeiro */}
          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Subtotal Peças</span>
              <span>{formatCurrency(valorItens)}</span>
            </div>
            {taxaEntrega > 0 && (
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Frete / Entrega</span>
                <span>+{formatCurrency(taxaEntrega)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-lg border-t border-border pt-2">
              <span>Total do Pedido</span>
              <span className="text-primary">{formatCurrency(totalGeral)}</span>
            </div>
            <div className="flex justify-between items-center text-sm pt-2 border-t border-border/50 text-muted-foreground">
              <span className="flex items-center gap-1.5 font-medium">
                <CreditCard className="w-4 h-4 text-primary" /> Forma de Pagamento:
              </span>
              <span className="font-bold uppercase text-foreground">{metodoPagamento}</span>
            </div>
            {pedido.mp_status && (
              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <span>Status Mercado Pago:</span>
                <span className="font-semibold text-foreground">{pedido.mp_status}</span>
              </div>
            )}
          </div>

          {/* Etapas do Ateliê */}
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase text-muted-foreground tracking-wider">
              Atualizar Status do Pedido
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: STATUS_PEDIDO.AGUARDANDO_PAGAMENTO, label: 'Aguardando Pgto', icon: Clock },
                { id: STATUS_PEDIDO.PAGO, label: 'Pago', icon: BadgeCheck },
                { id: STATUS_PEDIDO.EM_PRODUCAO, label: 'Em Produção', icon: Sparkles },
                { id: STATUS_PEDIDO.ENVIADO, label: 'Enviado', icon: Package },
                { id: STATUS_PEDIDO.ENTREGUE, label: 'Entregue', icon: CheckCircle2 },
                { id: STATUS_PEDIDO.CANCELADO, label: 'Cancelado', icon: XCircle },
              ].map((st) => {
                const Icon = st.icon;
                const active = currentStatus === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onUpdateStatus(pedido, st.id)}
                    disabled={active}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'border-primary bg-secondary text-primary ring-2 ring-primary/20'
                        : 'border-border hover:bg-muted text-muted-foreground'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onOpenReceipt && (
              <button
                type="button"
                onClick={() => onOpenReceipt(pedido)}
                className="px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-muted text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            )}
            {onNotifyMotoboy && (
              <button
                type="button"
                onClick={() => onNotifyMotoboy(pedido)}
                className="px-3.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                Enviar WhatsApp
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
