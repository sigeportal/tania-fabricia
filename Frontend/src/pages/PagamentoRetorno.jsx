import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  Package,
  ShoppingBag,
  Copy,
  Check,
} from "lucide-react";
import { MercadoPagoService } from "@/components/api/services";
import { Button } from "@/components/ui/button";

export default function PagamentoRetorno() {
  const [searchParams] = useSearchParams();
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const rawStatus = (
    searchParams.get("collection_status") ||
    searchParams.get("status") ||
    "pending"
  ).toLowerCase();

  const paymentId =
    searchParams.get("payment_id") || searchParams.get("collection_id") || "";

  let lastOrder = null;
  try {
    const saved = sessionStorage.getItem("tania_last_order");
    if (saved) lastOrder = JSON.parse(saved);
  } catch {
    lastOrder = null;
  }

  const orderNumber =
    searchParams.get("pedido") ||
    lastOrder?.publicNumber ||
    (searchParams.get("external_reference")
      ? `ORD-${String(searchParams.get("external_reference")).padStart(6, "0")}`
      : "");

  const orderEmail = lastOrder?.email || "";

  useEffect(() => {
    if (!paymentId || paymentId === "null") return;

    const sync = async () => {
      try {
        setSyncing(true);
        const resp = await MercadoPagoService.syncPayment(paymentId);
        if (resp?.message) setSyncMessage(resp.message);
      } catch (err) {
        console.warn("Sincronização imediata do pagamento falhou (webhook atualizará):", err);
      } finally {
        setSyncing(false);
      }
    };

    sync();
  }, [paymentId]);

  const isApproved = rawStatus === "approved";
  const isFailure = rawStatus === "failure" || rawStatus === "rejected" || rawStatus === "cancelled";

  const handleCopy = () => {
    if (!orderNumber) return;
    navigator.clipboard?.writeText(orderNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14 text-center">
      <div className="bg-card border border-border rounded-3xl p-8 shadow-sm space-y-6">
        {isApproved ? (
          <>
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-foreground">Pagamento Aprovado!</h1>
              <p className="text-sm text-muted-foreground mt-1.5">
                Muito obrigada pela sua compra! Seu pedido já foi confirmado e seguirá para a produção artesanal no ateliê.
              </p>
            </div>
          </>
        ) : isFailure ? (
          <>
            <div className="w-16 h-16 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto">
              <XCircle className="w-10 h-10" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-foreground">Pagamento Não Concluído</h1>
              <p className="text-sm text-muted-foreground mt-1.5">
                O pagamento foi cancelado ou recusado pelo Mercado Pago. Você pode tentar novamente ou falar conosco.
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
              <Clock className="w-10 h-10" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-foreground">Pagamento Pendente</h1>
              <p className="text-sm text-muted-foreground mt-1.5">
                Estamos aguardando a confirmação do seu pagamento (PIX ou boleto). Assim que aprovado, atualizaremos o status automaticamente.
              </p>
            </div>
          </>
        )}

        {orderNumber && (
          <div className="p-4 rounded-2xl bg-secondary/60 border border-primary/20 flex items-center justify-between gap-2 text-left">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                Número do Pedido
              </p>
              <p className="text-lg font-extrabold text-primary">{orderNumber}</p>
              {orderEmail && (
                <p className="text-xs text-muted-foreground mt-0.5">{orderEmail}</p>
              )}
            </div>
            <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={handleCopy}>
              {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied ? "Copiado" : "Copiar"}
            </Button>
          </div>
        )}

        {syncing && (
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            Sincronizando confirmação com o ateliê...
          </p>
        )}

        {!syncing && paymentId && (
          <p className="text-[11px] text-muted-foreground">
            ID do Pagamento Mercado Pago: <strong>{paymentId}</strong>
            {syncMessage ? ` • ${syncMessage}` : ""}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link to="/Rastrear" className="flex-1">
            <Button className="w-full rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold">
              <Package className="w-4 h-4 mr-2" />
              Acompanhar Pedido
            </Button>
          </Link>
          <Link to="/Produtos" className="flex-1">
            <Button variant="outline" className="w-full rounded-xl">
              <ShoppingBag className="w-4 h-4 mr-2" />
              Voltar à Loja
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
