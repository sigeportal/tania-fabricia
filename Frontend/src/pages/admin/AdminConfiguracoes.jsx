import React, { useState, useEffect } from 'react';
import {
  Store,
  Truck,
  Save,
  CheckCircle2,
  Clock,
  Phone,
  Sparkles,
} from 'lucide-react';
import AdminLayout from '@/components/admin/AdminLayout';
import { AdminCatalogService } from '@/services/adminCatalog';
import { getStoreSettings, saveStoreSettings } from '@/services/storeSettings';

export default function AdminConfiguracoes() {
  const [storeForm, setStoreForm] = useState(() => getStoreSettings());
  const [operatingHours, setOperatingHours] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      setStoreForm(getStoreSettings());
      const hours = await AdminCatalogService.getOperatingHours();
      setOperatingHours(hours);
    } catch (err) {
      console.error('Erro ao carregar configurações:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveAll = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setSavedSuccess(false);

    try {
      saveStoreSettings({
        ...storeForm,
        localDeliveryFee: Number(storeForm.localDeliveryFee) || 0,
        shippingFixedFee: Number(storeForm.shippingFixedFee) || 0,
      });

      if (operatingHours.length > 0) {
        await Promise.all(
          operatingHours.map((h) =>
            AdminCatalogService.updateOperatingHour({
              ...h,
              funciona: h.funciona !== undefined ? h.funciona : h.funcionaInt === 1,
            }).catch(() => null)
          )
        );
      }

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      alert(`Erro ao salvar configurações: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminLayout onRefresh={loadSettings} isRefreshing={isLoading}>
      <form onSubmit={handleSaveAll} className="space-y-6 max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-foreground">
              Configurações do Ateliê
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Configure modalidades de entrega, taxas de frete, retirada e informações do ateliê
            </p>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="self-start sm:self-auto px-5 py-2.5 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 shadow transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Salvando...' : 'Salvar Configurações'}</span>
          </button>
        </div>

        {savedSuccess && (
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-2 shadow-sm">
            <CheckCircle2 className="w-4 h-4" />
            <span>Configurações do ateliê salvas com sucesso!</span>
          </div>
        )}

        {/* Dados do Ateliê & Retirada */}
        <div className="rounded-2xl border border-border bg-card shadow-sm p-6 space-y-4">
          <h3 className="font-bold text-base flex items-center gap-2 text-foreground">
            <Store className="w-5 h-5 text-primary" />
            Dados do Ateliê & Retirada
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">WhatsApp do Ateliê</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={storeForm.whatsapp}
                  onChange={(e) => setStoreForm((p) => ({ ...p, whatsapp: e.target.value }))}
                  placeholder="(00) 90000-0000"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-input bg-background"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Instagram</label>
              <input
                type="text"
                value={storeForm.instagram}
                onChange={(e) => setStoreForm((p) => ({ ...p, instagram: e.target.value }))}
                placeholder="@taniafabricia.costuracriativa"
                className="w-full px-3 py-2 text-sm rounded-xl border border-input bg-background"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Endereço / Instrução para Retirada no Ateliê
              </label>
              <input
                type="text"
                value={storeForm.pickupAddress}
                onChange={(e) => setStoreForm((p) => ({ ...p, pickupAddress: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-input bg-background"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                Aviso de Prazo de Produção Artesanal
              </label>
              <input
                type="text"
                value={storeForm.productionDaysNote}
                onChange={(e) => setStoreForm((p) => ({ ...p, productionDaysNote: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-input bg-background"
              />
            </div>
          </div>
        </div>

        {/* Entrega Local & Correios */}
        <div className="rounded-2xl border border-border bg-card shadow-sm p-6 space-y-4">
          <h3 className="font-bold text-base flex items-center gap-2 text-foreground">
            <Truck className="w-5 h-5 text-primary" />
            Frete & Entrega
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Taxa de Entrega Local (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={storeForm.localDeliveryFee}
                onChange={(e) => setStoreForm((p) => ({ ...p, localDeliveryFee: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-input bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Modo de Frete (Correios / Transportadora)
              </label>
              <select
                value={storeForm.shippingFeeMode}
                onChange={(e) => setStoreForm((p) => ({ ...p, shippingFeeMode: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-input bg-background"
              >
                <option value="a_combinar">A combinar via WhatsApp</option>
                <option value="fixo">Frete fixo nacional</option>
              </select>
            </div>

            {storeForm.shippingFeeMode === 'fixo' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Valor do Frete Fixo (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={storeForm.shippingFixedFee}
                  onChange={(e) => setStoreForm((p) => ({ ...p, shippingFixedFee: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-input bg-background"
                />
              </div>
            )}
          </div>
        </div>
      </form>
    </AdminLayout>
  );
}
