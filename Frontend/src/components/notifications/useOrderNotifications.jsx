import { useEffect, useRef, useState } from "react";
import { OrderService, AuthService } from "@/components/api/services";
const logo = '/icons/icon-192.png';

const statusLabels = {
  "0": "Aguardando Pagamento",
  "1": "Pago",
  "2": "Em Produção",
  "3": "Enviado",
  "4": "Entregue"
};

function formatStatusLabel(status) {
  const key = String(status ?? "");
  return statusLabels[key] || key || "Atualizado";
}

export function useOrderNotifications(pollingInterval = 30000) {
  const [hasPermission, setHasPermission] = useState(false);
  const [inAppNotifications, setInAppNotifications] = useState([]);
  const lastStatusRef = useRef(null);
  const intervalRef = useRef(null);
  const isPageVisible = useRef(true);

  // Detectar se a página está visível
  useEffect(() => {
    // 1. Pega o token de autenticação do localStorage.
    // Altere 'authToken' se a chave do seu token for outra.
    const userSession = localStorage.getItem('user_session');

    // 2. Se NÃO houver token, o hook para aqui. Nada mais acontece.
    if (!userSession) {
      return;
    }

    // 3. Se houver token, a lógica continua...
    // Configura o listener de visibilidade da página
    const handleVisibilityChange = () => {
      isPageVisible.current = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Inicia o processo de pedir permissão e ligar o polling
    requestPermission().then(granted => {
      if (granted) {
        startPolling();
      }
    });

    // 4. Função de limpeza: para o polling e remove o listener
    // quando o componente que usa o hook for desmontado.
    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Solicitar permissão para notificações
  const requestPermission = async () => {
    if (!("Notification" in window)) {
      // Browser doesn't support notifications, return false
      return false;
    }

    if (Notification.permission === "granted") {
      setHasPermission(true);
      return true;
    }

    if (Notification.permission !== "denied") {
      const permission = await Notification.requestPermission();
      const granted = permission === "granted";
      setHasPermission(granted);
      return granted;
    }

    return false;
  };

  // Mostrar notificação nativa (quando app está em background)
  const showBrowserNotification = (order, oldStatus, newStatus) => {
    if (!hasPermission) return;

    const title = `Pedido #${order.id} atualizado!`;
    const body = `Status: ${formatStatusLabel(oldStatus)} → ${formatStatusLabel(newStatus)}`;

    const notification = new Notification(title, {
      body,
      icon: logo,
      badge: logo,
      tag: `order-${order.id}`,
      requireInteraction: false,
      vibrate: [200, 100, 200]
    });

    notification.onclick = () => {
      window.focus();
      notification.close();
    };

    setTimeout(() => notification.close(), 10000);
  };

  // Mostrar notificação in-app (quando usuário está navegando)
  const showInAppNotification = (order, oldStatus, newStatus) => {
    const newNotification = {
      id: Date.now(),
      orderId: order.id,
      message: `Pedido #${order.id} atualizado!`,
      status: `${formatStatusLabel(oldStatus)} → ${formatStatusLabel(newStatus)}`,
      timestamp: new Date()
    };

    setInAppNotifications(prev => [newNotification, ...prev]);

    // Remover automaticamente após 8 segundos
    setTimeout(() => {
      setInAppNotifications(prev => prev.filter(n => n.id !== newNotification.id));
    }, 8000);
  };

  // Remover notificação in-app manualmente
  const dismissInAppNotification = (id) => {
    setInAppNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Verificar mudanças de status
  const checkOrderStatus = async () => {
    try {
      const currentUser = await AuthService.getCurrentUser();
      const orders = await OrderService.list({ customer_id: currentUser.id });

      const savedStatus = localStorage.getItem('order_status_cache');
      const previousStatus = savedStatus ? JSON.parse(savedStatus) : {};

      orders.forEach(order => {
        const orderId = order.codigo;
        const currentStatus = order.estado;
        const previousOrderStatus = previousStatus[orderId];

        if (previousOrderStatus !== undefined &&
          previousOrderStatus !== currentStatus &&
          currentStatus !== "3") {

          // Se a página está visível, mostrar notificação in-app
          // Se não, mostrar notificação do navegador
          if (isPageVisible.current) {
            showInAppNotification(
              { id: orderId },
              previousOrderStatus,
              currentStatus
            );
          } else {
            showBrowserNotification(
              { id: orderId },
              previousOrderStatus,
              currentStatus
            );
          }
        }

        previousStatus[orderId] = currentStatus;
      });

      localStorage.setItem('order_status_cache', JSON.stringify(previousStatus));

    } catch (error) {
      // Error handling is handled by the try-catch block
    }
  };

  const startPolling = () => {
    if (intervalRef.current) return;
    checkOrderStatus();
    intervalRef.current = setInterval(checkOrderStatus, pollingInterval);
  };

  const stopPolling = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => {
    requestPermission().then(granted => {
      if (granted) {
        startPolling();
      }
    });

    return () => stopPolling();
  }, []);

  return {
    hasPermission,
    requestPermission,
    startPolling,
    stopPolling,
    inAppNotifications,
    dismissInAppNotification
  };
}