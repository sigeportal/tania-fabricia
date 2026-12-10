import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatCurrency, formatPaymentMethod, formatDeliveryType } from '@/services/adminOrders';
import { useTheme } from '@/hooks/useTheme';

export default function ThermalReceiptModal({ pedido, isOpen, onClose }) {
  const { currentLogo } = useTheme();
  if (!isOpen || !pedido) return null;

  const handlePrint = () => {
    window.print();
  };

  const valorItens = Number(pedido.valor) || 0;
  const taxaEntrega = Number(pedido.taxa_entrega) || 0;
  const totalGeral = valorItens + taxaEntrega;
  const metodoPagamento = formatPaymentMethod(pedido.tipo_pgm);
  const numeroPublico = pedido.numero_publico || `#${pedido.codigo}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header do modal */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-muted/40 print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-sm">Comprovante do Pedido (80mm)</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pré-visualização da Comanda */}
        <div className="flex-1 overflow-y-auto p-4 bg-muted/20 flex justify-center">
          <div
            id="printable-receipt"
            className="w-[300px] bg-white text-black p-4 font-mono text-xs shadow-md border border-neutral-300 leading-tight print:w-full print:border-none print:shadow-none print:p-0"
          >
            {/* Cabeçalho */}
            <div className="text-center border-b border-dashed border-black pb-3 mb-2">
              <div className="w-40 aspect-[16/9] mx-auto mb-2 rounded-lg overflow-hidden border border-neutral-300 flex items-center justify-center bg-white">
                <img
                  src={currentLogo}
                  alt="Ateliê Tânia Fabrícia"
                  className="w-full h-full object-cover"
                />
              </div>
              <h1 className="text-base font-black uppercase tracking-wider">TÂNIA FABRÍCIA</h1>
              <p className="text-[10px] font-semibold">COSTURA CRIATIVA • BORDADOS ARTESANAIS</p>
              <div className="my-2 border border-black py-1 px-2 font-bold text-sm inline-block">
                PEDIDO {numeroPublico}
              </div>
              <p className="text-[10px]">
                {pedido.data ? new Date(pedido.data).toLocaleDateString('pt-BR') : ''}
              </p>
            </div>

            {/* Dados do Cliente e Entrega */}
            <div className="border-b border-dashed border-black pb-2 mb-2 text-[11px] space-y-0.5">
              <div className="font-bold text-xs uppercase">{pedido.cli_nome || 'Cliente'}</div>
              {pedido.telefone && <div>WhatsApp: {pedido.telefone}</div>}
              {pedido.email && <div className="break-all">E-mail: {pedido.email}</div>}
              <div className="pt-1">
                <span className="font-bold">Modalidade: </span>
                <span>{formatDeliveryType(pedido.tipo_entrega)}</span>
              </div>
              <div>
                <span className="font-bold">Endereço: </span>
                <span>{pedido.end_entrega || 'Retirada no Ateliê'}</span>
              </div>
              {pedido.codigo_rastreio && (
                <div className="pt-0.5">
                  <span className="font-bold">Rastreio: </span>
                  <span>{pedido.codigo_rastreio}</span>
                </div>
              )}
            </div>

            {/* Itens do Pedido */}
            <div className="border-b border-dashed border-black pb-2 mb-2">
              <div className="font-bold text-[11px] mb-1 uppercase">PEÇAS DO PEDIDO</div>
              <div className="space-y-2">
                {pedido.itens && pedido.itens.length > 0 ? (
                  pedido.itens.map((item, idx) => (
                    <div key={idx} className="border-b border-dotted border-neutral-300 pb-1">
                      <div className="flex justify-between font-bold gap-2">
                        <span>{item.quantidade}x {item.nome}</span>
                        <span className="shrink-0">{formatCurrency(item.valor * item.quantidade)}</span>
                      </div>
                      {item.personalizacao && (
                        <div className="pl-2 text-[10px] font-semibold text-neutral-800 mt-0.5">
                          Personalização: {item.personalizacao}
                        </div>
                      )}
                      {item.obs && (
                        <div className="pl-2 text-[10px] italic text-neutral-600">
                          Obs: {item.obs}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="italic text-[10px]">Nenhum item discriminado</div>
                )}
              </div>
            </div>

            {/* Totais e Pagamento */}
            <div className="border-b border-dashed border-black pb-2 mb-2 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span>Subtotal Peças:</span>
                <span>{formatCurrency(valorItens)}</span>
              </div>
              {taxaEntrega > 0 && (
                <div className="flex justify-between">
                  <span>Frete / Entrega:</span>
                  <span>+{formatCurrency(taxaEntrega)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black border-t border-black pt-1 mt-1">
                <span>TOTAL:</span>
                <span>{formatCurrency(totalGeral)}</span>
              </div>
              <div className="pt-1 flex justify-between">
                <span className="font-bold">Pagamento:</span>
                <span className="font-bold uppercase">{metodoPagamento}</span>
              </div>
              {pedido.estado && (
                <div className="flex justify-between">
                  <span className="font-bold">Status:</span>
                  <span className="uppercase">{pedido.estado}</span>
                </div>
              )}
            </div>

            {/* Observações Gerais */}
            {pedido.obs && (
              <div className="border-b border-dashed border-black pb-2 mb-2 text-[10px]">
                <span className="font-bold">OBSERVAÇÕES:</span>
                <p className="italic mt-0.5">{pedido.obs}</p>
              </div>
            )}

            {/* Rodapé */}
            <div className="text-center text-[9px] pt-1 text-neutral-700 space-y-0.5">
              <div className="font-bold">Obrigada pela preferência!</div>
              <div>Feito à mão com amor • Tânia Fabrícia</div>
            </div>
          </div>
        </div>

        {/* Rodapé do Modal */}
        <div className="p-3 border-t border-border bg-card flex justify-end gap-2 print:hidden">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-border hover:bg-muted transition-colors"
          >
            Fechar
          </button>
          <button
            onClick={handlePrint}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 shadow"
          >
            <Printer className="w-4 h-4" />
            Imprimir Comprovante
          </button>
        </div>
      </div>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-receipt, #printable-receipt * {
            visibility: visible;
          }
          #printable-receipt {
            position: fixed;
            left: 0;
            top: 0;
            width: 80mm !important;
            margin: 0 !important;
            padding: 2mm !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>
    </div>
  );
}
