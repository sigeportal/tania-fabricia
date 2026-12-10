import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Package,
  Search,
  AlertCircle,
  Clock,
  BadgeCheck,
  Sparkles,
  Truck,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  RefreshCw,
  MapPin,
} from "lucide-react";
import { OrderService, CorreiosService } from "@/components/api/services";
import {
  parseOrderStatus,
  STATUS_CONFIG,
  formatCurrency,
  formatDeliveryType,
} from "@/services/adminOrders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const TIMELINE_STEPS = [
  { id: 0, label: "Aguardando Pagamento", desc: "Pedido registrado no ateliê", icon: Clock },
  { id: 1, label: "Pago", desc: "Pagamento confirmado", icon: BadgeCheck },
  { id: 2, label: "Em Produção", desc: "Costura e bordado artesanal", icon: Sparkles },
  { id: 3, label: "Enviado", desc: "Despachado / pronto para retirada", icon: Truck },
  { id: 4, label: "Entregue", desc: "Pedido finalizado", icon: CheckCircle2 },
];

function formatSroDateTime(rawDate) {
  if (!rawDate) return "";
  try {
    const dt = new Date(rawDate);
    if (isNaN(dt.getTime())) return String(rawDate);
    return dt.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(rawDate);
  }
}

export default function RastrearPedido() {
  const [searchParams] = useSearchParams();

  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [orderData, setOrderData] = useState(null);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [sroData, setSroData] = useState(null);
  const [loadingSro, setLoadingSro] = useState(false);
  const [sroError, setSroError] = useState("");

  useEffect(() => {
    const numParam = searchParams.get("numero") || searchParams.get("pedido") || "";
    const emailParam = searchParams.get("email") || "";

    if (numParam) {
      setOrderNumber(numParam);
    }
    if (emailParam) {
      setEmail(emailParam);
    }

    if (!numParam && !emailParam) {
      try {
        const last = JSON.parse(sessionStorage.getItem("tania_last_order") || "null");
        if (last?.publicNumber) setOrderNumber(last.publicNumber);
        if (last?.email) setEmail(last.email);
      } catch {
        // ignora
      }
    }
  }, [searchParams]);

  const loadSroTracking = async (trackingCode) => {
    const clean = String(trackingCode || "").trim();
    if (clean.length < 8) return;
    try {
      setLoadingSro(true);
      setSroError("");
      const data = await CorreiosService.rastrearObjeto(clean);
      setSroData(data);
    } catch (err) {
      setSroError(
        err?.message || "Não foi possível consultar o rastreamento nos Correios no momento."
      );
    } finally {
      setLoadingSro(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setOrderData(null);
    setSroData(null);
    setSroError("");

    if (!orderNumber.trim() || !email.trim()) {
      setErrorMsg("Informe o número do pedido e o e-mail utilizado na compra.");
      return;
    }

    try {
      setLoading(true);
      const data = await OrderService.trackPublic(orderNumber.trim(), email.trim());
      setOrderData(data);
      if (data?.codigo_rastreio) {
        loadSroTracking(data.codigo_rastreio);
      }
    } catch (err) {
      setErrorMsg(
        err?.message || "Não foi possível localizar o pedido. Verifique o número e o e-mail."
      );
    } finally {
      setLoading(false);
    }
  };

  const baseStatusId = orderData ? parseOrderStatus(orderData.estado) : 0;
  const isCancelled = baseStatusId === 5;
  const currentStatusId =
    !isCancelled && sroData?.entregue ? Math.max(baseStatusId, 4) : baseStatusId;
  const statusInfo = STATUS_CONFIG[currentStatusId] || STATUS_CONFIG[0];

  const handleCopyTracking = () => {
    if (!orderData?.codigo_rastreio) return;
    navigator.clipboard?.writeText(orderData.codigo_rastreio);
    setCopiedTracking(true);
    setTimeout(() => setCopiedTracking(false), 2000);
  };

  const trackingExternalUrl =
    orderData?.link_rastreio?.trim() ||
    "https://rastreamento.correios.com.br/app/index.php";

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar para o início</span>
      </Link>

      <div className="text-center mb-8">
        <div className="w-14 h-14 rounded-full bg-secondary text-primary flex items-center justify-center mx-auto mb-4">
          <Package className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-extrabold text-foreground">Acompanhar Pedido</h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          Informe os dados abaixo para consultar o status do seu pedido
        </p>
      </div>

      {/* Formulário de Consulta */}
      <form
        onSubmit={handleSubmit}
        className="bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div className="space-y-1.5">
          <Label htmlFor="orderNumber" className="font-semibold text-sm">
            Número do Pedido *
          </Label>
          <Input
            id="orderNumber"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Ex: ORD-20261119-000001"
            className="rounded-xl h-11"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" className="font-semibold text-sm">
            E-mail do Pedido *
          </Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seuemail@exemplo.com"
            className="rounded-xl h-11"
            required
          />
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-xs text-destructive flex items-start gap-2.5 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Consultando...
            </>
          ) : (
            <>
              <Search className="w-4 h-4 mr-2" />
              Consultar Pedido
            </>
          )}
        </Button>
      </form>

      {/* Resultado do Rastreamento */}
      {orderData && (
        <div className="mt-8 bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-sm space-y-6 animate-in fade-in slide-in-from-bottom-3">
          {/* Cabeçalho do Pedido */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                Pedido Localizado
              </p>
              <h2 className="text-xl font-extrabold text-foreground">
                {orderData.numero_publico || `#${orderData.codigo}`}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Cliente: <strong className="text-foreground">{orderData.cli_nome}</strong> •{" "}
                {formatDeliveryType(orderData.tipo_entrega)}
              </p>
            </div>
            <span
              className={`self-start sm:self-center px-3 py-1 rounded-full text-xs font-bold border ${statusInfo.badgeClass}`}
            >
              {statusInfo.label}
            </span>
          </div>

          {/* Timeline de Status */}
          {isCancelled ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-400 flex items-center gap-3">
              <XCircle className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-bold text-sm">Pedido Cancelado</p>
                <p className="text-xs opacity-90">
                  Caso tenha dúvidas, entre em contato com o ateliê pelo WhatsApp.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Andamento do Pedido
              </h3>
              <div className="space-y-3">
                {TIMELINE_STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const completed = currentStatusId >= step.id;
                  const isCurrent = currentStatusId === step.id;
                  return (
                    <div key={step.id} className="flex items-start gap-3.5 relative">
                      {index < TIMELINE_STEPS.length - 1 && (
                        <div
                          className={`absolute left-4 top-8 w-0.5 h-7 ${
                            currentStatusId > step.id ? "bg-primary" : "bg-border"
                          }`}
                        />
                      )}
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                          completed
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-muted text-muted-foreground border-border"
                        } ${isCurrent ? "ring-4 ring-primary/20" : ""}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="pt-0.5">
                        <p
                          className={`text-sm font-bold leading-tight ${
                            completed ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="text-xs text-muted-foreground">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bloco de Código de Rastreio dos Correios / Transportadora */}
          {orderData.codigo_rastreio && (
            <div className="p-4 rounded-2xl bg-secondary/60 border border-primary/20 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-primary" />
                    Código de Rastreio (Correios / Transportadora)
                  </p>
                  <p className="text-base font-extrabold text-primary mt-0.5 tracking-wide">
                    {orderData.codigo_rastreio}
                  </p>
                  {sroData?.tipo_postal && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Modalidade: <strong className="text-foreground">{sroData.tipo_postal}</strong>
                      {sroData.dt_prevista && !sroData.entregue
                        ? ` • Previsão: ${formatSroDateTime(sroData.dt_prevista).split(" ")[0]}`
                        : ""}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingSro}
                    className="rounded-xl"
                    onClick={() => loadSroTracking(orderData.codigo_rastreio)}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loadingSro ? "animate-spin" : ""}`} />
                    {loadingSro ? "Atualizando..." : "Atualizar rastreio"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-xl"
                    onClick={handleCopyTracking}
                  >
                    {copiedTracking ? (
                      <Check className="w-3.5 h-3.5 mr-1" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 mr-1" />
                    )}
                    {copiedTracking ? "Copiado" : "Copiar"}
                  </Button>
                </div>
              </div>

              {loadingSro && !sroData && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <span>Consultando movimentações nos Correios...</span>
                </div>
              )}

              {sroError && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{sroError}</span>
                </div>
              )}

              {Array.isArray(sroData?.eventos) && sroData.eventos.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-primary/15">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Movimentações nos Correios
                  </p>
                  <div className="space-y-2.5">
                    {sroData.eventos.map((ev, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          idx === 0
                            ? "bg-card border-primary/35 shadow-xs"
                            : "bg-card/70 border-border"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <span className="font-bold text-foreground">{ev.descricao}</span>
                          {ev.data_hora && (
                            <span className="text-[11px] text-muted-foreground shrink-0">
                              {formatSroDateTime(ev.data_hora)}
                            </span>
                          )}
                        </div>
                        {ev.detalhe && (
                          <p className="text-muted-foreground">{ev.detalhe}</p>
                        )}
                        {(ev.local || ev.destino) && (
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1 pt-0.5">
                            <MapPin className="w-3 h-3 text-primary shrink-0" />
                            <span>
                              {ev.local}
                              {ev.destino ? ` → ${ev.destino}` : ""}
                            </span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sroData &&
                (!Array.isArray(sroData.eventos) || sroData.eventos.length === 0) &&
                sroData.mensagem && (
                  <div className="p-3 rounded-xl bg-card/80 border border-border text-xs text-muted-foreground flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{sroData.mensagem}</span>
                  </div>
                )}

              <a
                href={trackingExternalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
              >
                <span>Acompanhar no site dos Correios / Transportadora</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Peças do Pedido */}
          {Array.isArray(orderData.itens) && orderData.itens.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-border">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Peças do Pedido
              </h3>
              <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                {orderData.itens.map((item, idx) => (
                  <div key={idx} className="p-3.5 text-sm space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {item.quantidade}x {item.nome}
                      </span>
                      <span className="font-bold text-primary shrink-0">
                        {formatCurrency((Number(item.valor) || 0) * (Number(item.quantidade) || 1))}
                      </span>
                    </div>
                    {item.personalizacao && (
                      <p className="text-xs text-primary bg-secondary/50 px-2.5 py-1 rounded-lg inline-block">
                        <strong>Personalização:</strong> {item.personalizacao}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Totais */}
          <div className="pt-3 border-t border-border space-y-1.5 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatCurrency(orderData.valor)}</span>
            </div>
            {Number(orderData.taxa_entrega) > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Frete / Entrega</span>
                <span>{formatCurrency(orderData.taxa_entrega)}</span>
              </div>
            )}
            <div className="flex justify-between font-extrabold text-base text-foreground pt-1">
              <span>Total</span>
              <span className="text-primary">
                {formatCurrency((Number(orderData.valor) || 0) + (Number(orderData.taxa_entrega) || 0))}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
