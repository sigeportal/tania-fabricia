import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  Store,
  Truck,
  Package,
  CreditCard,
  Smartphone,
  Sparkles,
  CheckCircle2,
  Copy,
  Check,
  Search,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  OrderService,
  AuthService,
  MercadoPagoService,
  CorreiosService,
  transformOrderToAPI,
} from "@/components/api/services";
import { CART_STORAGE_KEY } from "@/components/cart/useCartCount";
import { getStoreSettings } from "@/services/storeSettings";
import { resolveImageUrl } from "@/utils/imageUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function formatBRL(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value) || 0);
}

function formatCepMask(value = "") {
  const digits = String(value).replace(/\D/g, "").slice(0, 8);
  if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return digits;
}

export default function Carrinho() {
  const navigate = useNavigate();
  const [storeSettings] = useState(() => getStoreSettings());
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [customerData, setCustomerData] = useState({
    id: 0,
    name: "",
    email: "",
    phone: "",
    address: "",
    notes: "",
  });

  const [deliveryType, setDeliveryType] = useState("RETIRADA"); // RETIRADA | LOCAL | CORREIOS
  const [paymentMethod, setPaymentMethod] = useState("mercadopago"); // mercadopago | pix
  const [createdOrder, setCreatedOrder] = useState(null);
  const [retryingPayment, setRetryingPayment] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Estados de CEP e Cotação Correios CWS
  const [cep, setCep] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [cepInfo, setCepInfo] = useState(null);
  const [loadingShipping, setLoadingShipping] = useState(false);
  const [shippingOptions, setShippingOptions] = useState([]);
  const [selectedShipping, setSelectedShipping] = useState(null);
  const [shippingError, setShippingError] = useState("");
  const [allowFallbackShipping, setAllowFallbackShipping] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) setCart(JSON.parse(saved));
    } catch {
      setCart([]);
    }

    AuthService.getCurrentUser()
      .then((user) => {
        if (user) {
          setCustomerData((prev) => ({
            ...prev,
            id: user.id || 0,
            name: user.name || user.displayName || prev.name,
            email: user.email || prev.email,
            phone: user.phone || prev.phone,
            address: user.address || prev.address,
          }));
        }
      })
      .catch(() => {
        // Visitante: continua normalmente sem login
      });
  }, []);

  const persistCart = (nextCart) => {
    setCart(nextCart);
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextCart));
    window.dispatchEvent(new Event("cartUpdated"));
    // Se a quantidade mudar, limpa cotação anterior para recalcular peso/altura
    if (deliveryType === "CORREIOS") {
      setShippingOptions([]);
      setSelectedShipping(null);
    }
  };

  const updateItemQty = (index, delta) => {
    const next = [...cart];
    const item = next[index];
    if (!item) return;
    const nextQty = item.quantity + delta;
    if (nextQty <= 0) {
      next.splice(index, 1);
    } else {
      const maxStock = item.stock !== null && item.stock > 0 ? item.stock : 999;
      item.quantity = Math.min(nextQty, maxStock);
    }
    persistCart(next);
  };

  const removeItem = (index) => {
    const next = cart.filter((_, i) => i !== index);
    persistCart(next);
  };

  const handleCalculateCorreios = async (rawCep = cep) => {
    const cleanCep = String(rawCep || "").replace(/\D/g, "");
    if (cleanCep.length !== 8) {
      setShippingError("Informe um CEP válido com 8 dígitos.");
      return;
    }

    setLoadingShipping(true);
    setShippingError("");
    setAllowFallbackShipping(false);
    setShippingOptions([]);
    setSelectedShipping(null);

    try {
      // 1. Consulta endereço pelo CEP (CWS ou fallback ViaCEP)
      const cepData = await CorreiosService.buscarCep(cleanCep).catch(() => null);
      if (cepData) {
        setCepInfo(cepData);
        const parts = [
          cepData.logradouro,
          addressNumber ? `nº ${addressNumber}` : "",
          cepData.bairro,
          cepData.localidade && cepData.uf ? `${cepData.localidade}/${cepData.uf}` : "",
          `CEP ${formatCepMask(cleanCep)}`,
        ].filter(Boolean);
        setCustomerData((prev) => ({ ...prev, address: parts.join(", ") }));
      }

      // 2. Consulta cotação real PAC/SEDEX na API CWS dos Correios
      const quote = await CorreiosService.calcularFrete(cleanCep, cart);
      const opcoes = Array.isArray(quote?.opcoes) ? quote.opcoes : [];

      if (opcoes.length === 0) {
        setShippingError(
          "Nenhuma modalidade dos Correios disponível para este CEP no momento. Você pode continuar com frete a combinar via WhatsApp."
        );
        setAllowFallbackShipping(true);
      } else {
        setShippingOptions(opcoes);
        setSelectedShipping(opcoes[0]);
      }
    } catch (err) {
      setShippingError(
        err?.message ||
          "Os Correios estão temporariamente indisponíveis. Você pode continuar com frete a combinar via WhatsApp."
      );
      setAllowFallbackShipping(true);
    } finally {
      setLoadingShipping(false);
    }
  };

  const handleCepChange = (value) => {
    const masked = formatCepMask(value);
    setCep(masked);
    const digits = masked.replace(/\D/g, "");
    if (digits.length === 8) {
      handleCalculateCorreios(digits);
    } else {
      setShippingOptions([]);
      setSelectedShipping(null);
      setShippingError("");
      setAllowFallbackShipping(false);
    }
  };

  const handleAddressNumberChange = (numVal) => {
    setAddressNumber(numVal);
    if (cepInfo) {
      const cleanCep = cep.replace(/\D/g, "");
      const parts = [
        cepInfo.logradouro,
        numVal.trim() ? `nº ${numVal.trim()}` : "",
        cepInfo.bairro,
        cepInfo.localidade && cepInfo.uf ? `${cepInfo.localidade}/${cepInfo.uf}` : "",
        cleanCep.length === 8 ? `CEP ${formatCepMask(cleanCep)}` : "",
      ].filter(Boolean);
      setCustomerData((prev) => ({ ...prev, address: parts.join(", ") }));
    }
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );

  const deliveryFee =
    deliveryType === "LOCAL"
      ? Number(storeSettings.localDeliveryFee) || 0
      : deliveryType === "CORREIOS"
      ? selectedShipping
        ? Number(selectedShipping.valor) || 0
        : allowFallbackShipping && storeSettings.shippingFeeMode === "fixo"
        ? Number(storeSettings.shippingFixedFee) || 0
        : 0
      : 0;

  const total = subtotal + deliveryFee;

  const handleCheckout = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (cart.length === 0) {
      setErrorMsg("Seu carrinho está vazio.");
      return;
    }

    if (!customerData.name.trim() || !customerData.email.trim() || !customerData.phone.trim()) {
      setErrorMsg("Preencha seu nome, e-mail e WhatsApp para finalizar o pedido.");
      return;
    }

    if (deliveryType === "CORREIOS") {
      if (cep.replace(/\D/g, "").length !== 8) {
        setErrorMsg("Informe um CEP válido e calcule o frete dos Correios antes de finalizar.");
        return;
      }
      if (!selectedShipping && !allowFallbackShipping) {
        setErrorMsg("Calcule e selecione uma opção dos Correios (PAC ou SEDEX) para continuar.");
        return;
      }
    }

    if (deliveryType !== "RETIRADA" && !customerData.address.trim()) {
      setErrorMsg("Informe o endereço completo (com número e CEP) para a entrega.");
      return;
    }

    const finalDeliveryType =
      deliveryType === "CORREIOS" && selectedShipping
        ? `CORREIOS_${String(selectedShipping.nome || "PAC").toUpperCase().replace(/\s+/g, "_")}`
        : deliveryType;

    try {
      setLoading(true);
      const orderPayload = transformOrderToAPI({
        customer_id: customerData.id || 0,
        customer_name: customerData.name.trim(),
        customer_email: customerData.email.trim().toLowerCase(),
        customer_phone: customerData.phone.trim(),
        delivery_type: finalDeliveryType,
        delivery_address:
          deliveryType === "RETIRADA"
            ? storeSettings.pickupAddress
            : customerData.address.trim(),
        subtotal,
        delivery_fee: deliveryFee,
        total_amount: total,
        payment_method: paymentMethod,
        payment_status: "pendente",
        status: "Aguardando Pagamento",
        notes: customerData.notes.trim().slice(0, 100),
        items: cart.map((item) => ({
          product_id: item.product_id || item.id,
          product_name: item.name,
          quantity: item.quantity,
          unit_price: item.price,
          personalization: item.personalization || "",
          additionals: item.additionals || [],
        })),
      });

      const response = await OrderService.create(orderPayload);

      const pedidoCodigo = response?.codigo || response?.Codigo || 0;
      const publicNumber =
        response?.numero_publico ||
        response?.Numero_publico ||
        (pedidoCodigo ? `ORD-${String(pedidoCodigo).padStart(6, "0")}` : "ORD-CONFIRMADO");

      const orderSummary = {
        codigo: pedidoCodigo,
        publicNumber,
        email: customerData.email.trim().toLowerCase(),
        total,
        paymentMethod,
        mpError: "",
      };

      sessionStorage.setItem("tania_last_order", JSON.stringify(orderSummary));
      persistCart([]);

      if (paymentMethod === "mercadopago" && pedidoCodigo > 0) {
        try {
          const pref = await MercadoPagoService.createPreference(
            pedidoCodigo,
            window.location.origin
          );
          const checkoutUrl = pref?.checkout_url || pref?.init_point || pref?.sandbox_init_point;
          if (checkoutUrl) {
            window.location.href = checkoutUrl;
            return;
          }
          orderSummary.mpError =
            pref?.error || "Não foi possível obter o link do Checkout Pro do Mercado Pago.";
        } catch (mpErr) {
          console.error("Erro ao criar preferência Mercado Pago:", mpErr);
          orderSummary.mpError =
            "Seu pedido foi salvo, mas não foi possível abrir o Mercado Pago agora. Tente novamente abaixo.";
        }
      }

      setCreatedOrder(orderSummary);
    } catch (err) {
      console.error("Erro ao criar pedido:", err);
      setErrorMsg("Não foi possível registrar seu pedido agora. Verifique sua conexão e tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleRetryMercadoPago = async () => {
    if (!createdOrder?.codigo) return;
    try {
      setRetryingPayment(true);
      const pref = await MercadoPagoService.createPreference(
        createdOrder.codigo,
        window.location.origin
      );
      const checkoutUrl = pref?.checkout_url || pref?.init_point || pref?.sandbox_init_point;
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }
      setCreatedOrder((prev) => ({
        ...prev,
        mpError: pref?.error || "Não foi possível gerar o link de pagamento.",
      }));
    } catch {
      setCreatedOrder((prev) => ({
        ...prev,
        mpError: "Falha ao conectar com o Mercado Pago. Verifique a configuração do servidor.",
      }));
    } finally {
      setRetryingPayment(false);
    }
  };

  const handleCopyCode = () => {
    if (!createdOrder?.publicNumber) return;
    navigator.clipboard?.writeText(createdOrder.publicNumber);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  if (createdOrder) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 text-center">
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm space-y-5">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-foreground">Pedido Registrado!</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Guarde o número abaixo para acompanhar o status da sua encomenda.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-secondary/60 border border-primary/20 flex items-center justify-between gap-2">
            <div className="text-left">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                Número do Pedido
              </p>
              <p className="text-lg font-extrabold text-primary">{createdOrder.publicNumber}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={handleCopyCode}
            >
              {copiedCode ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
              {copiedCode ? "Copiado" : "Copiar"}
            </Button>
          </div>

          <div className="text-xs text-muted-foreground space-y-1 bg-muted/60 rounded-xl p-3.5 text-left">
            <p>
              <strong>E-mail para rastreamento:</strong> {createdOrder.email}
            </p>
            <p>
              <strong>Total:</strong> {formatBRL(createdOrder.total)}
            </p>
            <p>
              <strong>Status inicial:</strong> Aguardando Pagamento
            </p>
          </div>

          {createdOrder.mpError && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs text-left space-y-2.5">
              <p>{createdOrder.mpError}</p>
              {createdOrder.codigo > 0 && (
                <Button
                  type="button"
                  size="sm"
                  disabled={retryingPayment}
                  onClick={handleRetryMercadoPago}
                  className="w-full rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
                >
                  <CreditCard className="w-4 h-4 mr-1.5" />
                  {retryingPayment ? "Gerando link..." : "Pagar agora com Mercado Pago"}
                </Button>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
              onClick={() => navigate("/Rastrear")}
            >
              Acompanhar Pedido
            </Button>
            <Button
              variant="outline"
              className="flex-1 rounded-xl"
              onClick={() => navigate("/Produtos")}
            >
              Continuar Comprando
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <Link
            to="/Produtos"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Continuar comprando</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground">Seu Carrinho</h1>
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <ShoppingBag className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-foreground">Seu carrinho está vazio</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Explore nossas peças de costura criativa e bordados artesanais.
          </p>
          <Button
            className="mt-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
            onClick={() => navigate("/Produtos")}
          >
            Ver Produtos
          </Button>
        </div>
      ) : (
        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Coluna Esquerda */}
          <div className="lg:col-span-2 space-y-6">
            {/* Itens do Carrinho */}
            <Card className="rounded-2xl border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">
                  Itens Selecionados ({cart.reduce((s, i) => s + i.quantity, 0)})
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {cart.map((item, idx) => {
                  const imgUrl = resolveImageUrl(item.image_url);
                  return (
                    <div key={`${item.id}-${idx}`} className="py-4 first:pt-0 last:pb-0 flex gap-4">
                      <div className="w-20 h-20 rounded-xl bg-muted overflow-hidden shrink-0">
                        {imgUrl ? (
                          <img src={imgUrl} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-primary/40" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-sm text-foreground leading-snug">
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            className="text-muted-foreground hover:text-destructive p-1"
                            aria-label="Remover item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {item.personalization && (
                          <p className="text-xs text-primary bg-secondary/60 rounded-lg px-2.5 py-1 mt-1.5 inline-block">
                            <strong>Personalização:</strong> {item.personalization}
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="flex items-center border border-border rounded-lg">
                            <button
                              type="button"
                              onClick={() => updateItemQty(idx, -1)}
                              className="p-1.5 hover:bg-muted rounded-l-lg"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 text-xs font-bold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateItemQty(idx, 1)}
                              className="p-1.5 hover:bg-muted rounded-r-lg"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="font-extrabold text-sm text-primary">
                            {formatBRL((Number(item.price) || 0) * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Dados do Cliente */}
            <Card className="rounded-2xl border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">Seus Dados</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="name">Nome Completo *</Label>
                  <Input
                    id="name"
                    value={customerData.name}
                    onChange={(e) => setCustomerData((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Seu nome completo"
                    className="rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail * (usado para rastrear o pedido)</Label>
                  <Input
                    id="email"
                    type="email"
                    value={customerData.email}
                    onChange={(e) => setCustomerData((p) => ({ ...p, email: e.target.value }))}
                    placeholder="seuemail@exemplo.com"
                    className="rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">WhatsApp / Telefone *</Label>
                  <Input
                    id="phone"
                    value={customerData.phone}
                    onChange={(e) => setCustomerData((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="(00) 90000-0000"
                    className="rounded-xl"
                    required
                  />
                </div>
              </CardContent>
            </Card>

            {/* Modalidade de Entrega + Cálculo Correios */}
            <Card className="rounded-2xl border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">Entrega / Frete</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryType("RETIRADA")}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      deliveryType === "RETIRADA"
                        ? "border-primary bg-secondary/70 text-foreground"
                        : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <Store className="w-5 h-5 text-primary mb-2" />
                    <div className="font-bold text-xs">Retirada no Ateliê</div>
                    <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">Grátis</div>
                  </button>

                  {storeSettings.localDeliveryEnabled && (
                    <button
                      type="button"
                      onClick={() => setDeliveryType("LOCAL")}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        deliveryType === "LOCAL"
                          ? "border-primary bg-secondary/70 text-foreground"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <Truck className="w-5 h-5 text-primary mb-2" />
                      <div className="font-bold text-xs">Entrega Local</div>
                      <div className="text-[11px] text-muted-foreground font-semibold mt-0.5">
                        {formatBRL(storeSettings.localDeliveryFee)}
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDeliveryType("CORREIOS")}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      deliveryType === "CORREIOS"
                        ? "border-primary bg-secondary/70 text-foreground"
                        : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <Package className="w-5 h-5 text-primary mb-2" />
                    <div className="font-bold text-xs">Correios (PAC / SEDEX)</div>
                    <div className="text-[11px] text-muted-foreground font-semibold mt-0.5">
                      {selectedShipping
                        ? `${selectedShipping.nome}: ${formatBRL(selectedShipping.valor)}`
                        : "Calcular por CEP"}
                    </div>
                  </button>
                </div>

                {/* Bloco de CEP e Cotação Correios */}
                {deliveryType === "CORREIOS" && (
                  <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div className="sm:col-span-2 space-y-1.5">
                        <Label htmlFor="cep">CEP de Destino *</Label>
                        <div className="flex gap-2">
                          <Input
                            id="cep"
                            value={cep}
                            onChange={(e) => handleCepChange(e.target.value)}
                            placeholder="00000-000"
                            maxLength={9}
                            className="rounded-xl bg-background"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={loadingShipping || cep.replace(/\D/g, "").length !== 8}
                            onClick={() => handleCalculateCorreios(cep)}
                            className="rounded-xl shrink-0"
                          >
                            {loadingShipping ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <Search className="w-4 h-4 mr-1.5" />
                                Calcular
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="addrNumber">Número / Compl.</Label>
                        <Input
                          id="addrNumber"
                          value={addressNumber}
                          onChange={(e) => handleAddressNumberChange(e.target.value)}
                          placeholder="Ex: 120, Ap 4"
                          className="rounded-xl bg-background"
                        />
                      </div>
                    </div>

                    {/* Opções PAC / SEDEX retornadas pelos Correios */}
                    {shippingOptions.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Escolha o serviço dos Correios *
                        </Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {shippingOptions.map((opt) => {
                            const active = selectedShipping?.codigo === opt.codigo;
                            return (
                              <button
                                key={opt.codigo}
                                type="button"
                                onClick={() => setSelectedShipping(opt)}
                                className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                                  active
                                    ? "border-primary bg-secondary text-foreground ring-2 ring-primary/20"
                                    : "border-border bg-background hover:bg-muted/50"
                                }`}
                              >
                                <div>
                                  <div className="font-bold text-sm">{opt.nome}</div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {opt.prazo_dias > 0
                                      ? `Até ${opt.prazo_dias} dia(s) útil(eis)`
                                      : "Prazo informado na postagem"}
                                  </div>
                                </div>
                                <div className="font-extrabold text-sm text-primary shrink-0">
                                  {formatBRL(opt.valor)}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Erro / Fallback controlado */}
                    {shippingError && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{shippingError}</span>
                      </div>
                    )}
                  </div>
                )}

                {deliveryType === "RETIRADA" ? (
                  <p className="text-xs text-muted-foreground bg-muted/60 rounded-xl p-3">
                    <strong>Retirada:</strong> {storeSettings.pickupAddress}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="address">Endereço completo de entrega *</Label>
                    <Textarea
                      id="address"
                      value={customerData.address}
                      onChange={(e) => setCustomerData((p) => ({ ...p, address: e.target.value }))}
                      placeholder="Rua, número, complemento, bairro, cidade/UF e CEP"
                      className="rounded-xl resize-none"
                      rows={2}
                      required
                    />
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <Label htmlFor="notes">Observações do pedido (opcional)</Label>
                  <Input
                    id="notes"
                    value={customerData.notes}
                    onChange={(e) => setCustomerData((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Ex.: embrulho para presente, prazo especial..."
                    className="rounded-xl"
                    maxLength={100}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Forma de Pagamento */}
            <Card className="rounded-2xl border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">Forma de Pagamento</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("mercadopago")}
                  className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                    paymentMethod === "mercadopago"
                      ? "border-primary bg-secondary/70"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-sm">Mercado Pago (Checkout Pro)</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      PIX, Cartão de Crédito/Débito ou Boleto
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("pix")}
                  className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                    paymentMethod === "pix"
                      ? "border-primary bg-secondary/70"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <Smartphone className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-sm">PIX / Combinar via WhatsApp</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Combine diretamente com o ateliê
                    </div>
                  </div>
                </button>
              </CardContent>
            </Card>
          </div>

          {/* Coluna Direita: Resumo */}
          <div className="lg:sticky lg:top-24">
            <Card className="rounded-2xl border-border shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">Resumo do Pedido</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{formatBRL(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>
                      Frete {selectedShipping ? `(${selectedShipping.nome})` : "/ Entrega"}
                    </span>
                    <span>
                      {deliveryType === "CORREIOS" && !selectedShipping
                        ? allowFallbackShipping
                          ? "A combinar"
                          : "Calcular CEP"
                        : deliveryFee === 0
                        ? "Grátis"
                        : formatBRL(deliveryFee)}
                    </span>
                  </div>
                  <div className="border-t border-border pt-2.5 flex justify-between text-base font-extrabold text-foreground">
                    <span>Total</span>
                    <span className="text-primary">{formatBRL(total)}</span>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-destructive bg-destructive/10 rounded-xl p-3 font-medium">
                    {errorMsg}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-sm shadow-md shadow-primary/20"
                >
                  {loading ? "Registrando pedido..." : "Finalizar Pedido"}
                </Button>

                <p className="text-[11px] text-center text-muted-foreground">
                  {storeSettings.productionDaysNote}
                </p>
              </CardContent>
            </Card>
          </div>
        </form>
      )}
    </div>
  );
}
