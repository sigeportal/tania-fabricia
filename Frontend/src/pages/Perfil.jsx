import React, { useState, useEffect } from "react";
import { AuthService } from "@/components/api/services";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User as UserIcon, Phone, MapPin, Mail, LogOut, Sparkles, Smartphone, Download } from "lucide-react";
import { createPageUrl } from "@/utils";
import ProtectedRoute from "../components/auth/ProtectedRoute";

function PerfilContent() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [userData, setUserData] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
  });

  useEffect(() => {
    loadUserData();

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setIsInstalled(isStandalone);

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      alert("Para instalar no seu celular:\n\n• No Android/Chrome: Toque nos três pontinhos no topo e selecione 'Instalar aplicativo' ou 'Adicionar à tela inicial'.\n• No iPhone/Safari: Toque no ícone de Compartilhar (quadrado com seta para cima) e escolha 'Adicionar à Tela de Início'.");
    }
  };

  const loadUserData = async () => {
    try {
      const currentUser = await AuthService.getCurrentUser();
      setUser(currentUser);
      setUserData({
        name: currentUser.name || "",
        email: currentUser.email || "",
        phone: currentUser.phone || "",
        address: currentUser.address || "",
      });
    } catch (error) {
      window.location.href = createPageUrl("Login");
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await AuthService.updateProfile({
        phone: userData.phone,
        address: userData.address,
      });
      alert("Dados atualizados com sucesso!");
      await loadUserData();
    } catch (error) {
      alert("Erro ao salvar dados. Tente novamente.");
    }
    setSaving(false);
  };

  const handleLogout = async () => {
    try {
      await AuthService.logout();
      window.location.href = createPageUrl("GoogleLogin");
    } catch (error) {
      localStorage.removeItem("user_session");
      window.location.href = createPageUrl("GoogleLogin");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 pt-6 pb-36 sm:py-10 space-y-6">
      <div>
        <h1 className="font-serif-title text-2xl sm:text-3xl font-bold text-foreground mb-1">
          Meu Perfil
        </h1>
        <p className="text-muted-foreground text-xs sm:text-sm">
          Mantenha seu endereço e telefone atualizados para entregas rápidas
        </p>
      </div>

      {/* Card PWA de Instalação */}
      <Card className="rounded-3xl bg-primary/5 border border-primary/20 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Smartphone className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-foreground">
              {isInstalled ? "Aplicativo Instalado 🎉" : "Instalar Aplicativo no Celular"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {isInstalled
                ? "Você já está usando a versão app da Tânia Fabrícia."
                : "Abra o catálogo direto da sua tela inicial como um app nativo."}
            </p>
          </div>
        </div>

        {!isInstalled && (
          <Button
            onClick={handleInstallApp}
            size="sm"
            className="rounded-xl px-4 py-2 font-bold text-xs gap-1.5 shrink-0 bg-primary text-primary-foreground shadow-md"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Instalar</span>
          </Button>
        )}
      </Card>

      <Card className="rounded-3xl bg-card border border-border shadow-sm overflow-hidden">
        <CardHeader className="border-b border-border p-6 bg-muted/30">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary text-xl font-bold">
              {userData.name ? userData.name.charAt(0).toUpperCase() : "T"}
            </div>
            <div>
              <CardTitle className="font-serif-title text-xl text-foreground">
                {userData.name || "Cliente Tânia Fabrícia"}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Cliente desde {new Date().getFullYear()}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-5">
          <div className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-xs font-semibold flex items-center gap-2 mb-1.5">
                <UserIcon className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Nome Completo</span>
              </Label>
              <Input
                id="name"
                value={userData.name}
                disabled
                className="bg-muted text-muted-foreground rounded-xl text-sm"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Nome vinculado à sua conta de acesso
              </p>
            </div>

            <div>
              <Label htmlFor="email" className="text-xs font-semibold flex items-center gap-2 mb-1.5">
                <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                <span>E-mail</span>
              </Label>
              <Input
                id="email"
                type="email"
                value={userData.email}
                disabled
                className="bg-muted text-muted-foreground rounded-xl text-sm"
              />
            </div>

            <div>
              <Label htmlFor="phone" className="text-xs font-semibold flex items-center gap-2 mb-1.5">
                <Phone className="w-3.5 h-3.5 text-primary" />
                <span>Telefone / WhatsApp</span>
              </Label>
              <Input
                id="phone"
                value={userData.phone}
                onChange={(e) => setUserData({ ...userData, phone: e.target.value })}
                placeholder="(00) 00000-0000"
                className="rounded-xl text-sm bg-background border-border"
              />
            </div>

            <div>
              <Label htmlFor="address" className="text-xs font-semibold flex items-center gap-2 mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-primary" />
                <span>Endereço Principal para Entrega</span>
              </Label>
              <Input
                id="address"
                value={userData.address}
                onChange={(e) => setUserData({ ...userData, address: e.target.value })}
                placeholder="Rua, número, complemento, bairro"
                className="rounded-xl text-sm bg-background border-border"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-border flex flex-col sm:flex-row gap-3">
            <Button
              className="flex-1 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-6 text-sm shadow-md"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Salvando..." : "Salvar Alterações"}
            </Button>

            <Button
              variant="outline"
              className="rounded-2xl flex items-center justify-center gap-2 border-border text-destructive hover:bg-destructive/10 py-6 text-sm"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4" />
              <span>Sair da Conta</span>
            </Button>
          </div>

          <div className="bg-secondary/60 border border-border p-4 rounded-2xl flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong className="text-foreground">Dica:</strong> Deixe seu endereço completo salvo para finalizar seus próximos pedidos de peças artesanais em poucos segundos!
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Perfil() {
  return (
    <ProtectedRoute>
      <PerfilContent />
    </ProtectedRoute>
  );
}
