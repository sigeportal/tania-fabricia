import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Minus, Scale, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useTheme } from "@/hooks/useTheme";
import ProductAdditionals from "./ProductAdditionals";
import WeightProductSelector from "./WeightProductSelector";
import { resolveImageUrl } from "@/utils/imageUtils";

function formatProductName(name = "") {
  if (!name) return "";
  return name
    .toLowerCase()
    .split(" ")
    .map((word) => {
      if (["de", "da", "do", "das", "dos", "com", "e", "ao", "na", "no"].includes(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ")
    .replace(/^./, (c) => c.toUpperCase());
}

export default function ProductCard({
  product,
  onAddToCart,
  cartQuantity,
  onUpdateQuantity,
  disabledOptionIds = [],
  onDisableOptions
}) {
  const { currentLogo, isDark } = useTheme();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [showWeightOptions, setShowWeightOptions] = useState(false);
  const [selectedWeightOptions, setSelectedWeightOptions] = useState([]);

  // Inicializar adicionais do produto se já estiver no carrinho
  const [selectedAdditionals, setSelectedAdditionals] = useState(
    cartQuantity > 0 ? product.additionals || [] : []
  );
  const [additionalsTotalPrice, setAdditionalsTotalPrice] = useState(
    cartQuantity > 0
      ? (product.additionals || []).reduce((sum, item) => sum + (item.valor || 0), 0)
      : 0
  );

  const isAvailable = product.available === 1;
  const imageSrc = resolveImageUrl(product.image_url);
  const totalUnitPrice = (product.price || 0) + additionalsTotalPrice;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`relative h-full ${!isAvailable ? "opacity-65 grayscale-[50%]" : ""}`}
    >
      <div
        className={`rounded-3xl bg-card border border-border p-4 shadow-sm hover:shadow-md hover:border-primary/70 transition-all duration-300 flex flex-col justify-between h-full group`}
      >
        <div>
          {/* Moldura de Imagem da Vitrine */}
          <div
            className={`relative h-44 sm:h-48 rounded-2xl overflow-hidden flex items-center justify-center mb-3.5 border ${
              isDark
                ? "bg-[#260C0E] border-[#4A1C21]"
                : "bg-[#F4F6F3] border-[#E2E7E0]"
            }`}
          >
            {imageSrc && !imageError ? (
              <>
                <img
                  src={imageSrc}
                  alt={product.name}
                  className={`w-full h-full object-cover object-center transition-all duration-500 group-hover:scale-105 ${
                    imageLoaded ? "opacity-100" : "opacity-0"
                  }`}
                  onLoad={() => setImageLoaded(true)}
                  onError={() => {
                    setImageError(true);
                    setImageLoaded(true);
                  }}
                />
                {!imageLoaded && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-primary" />
                  </div>
                )}
              </>
            ) : (
              /* Placeholder Elegante de Confeitaria (Sem ícone de carne/lanche) */
              <div className="flex flex-col items-center justify-center p-4 text-center select-none">
                <div
                  className={`w-28 aspect-[16/9] rounded-xl overflow-hidden border shadow-sm transition-transform duration-300 group-hover:scale-105 bg-[#FDE4EC] ${
                    isDark
                      ? "border-primary/40"
                      : "border-primary/25"
                  }`}
                >
                  <img
                    src={currentLogo}
                    alt="Ateliê Tânia Fabrícia"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mt-2">
                  Ateliê Tânia Fabrícia
                </span>
              </div>
            )}

            {/* Etiqueta Superior */}
            <span
              className={`absolute top-2.5 left-2.5 backdrop-blur-md text-[10px] font-bold px-2.5 py-0.5 rounded-lg border flex items-center gap-1 ${
                isDark
                  ? "bg-[#260C0E]/90 text-[#D4AF37] border-[#D4AF37]/35"
                  : "bg-white/90 text-[#4F5A4A] border-[#D8DFD6]"
              }`}
            >
              <Sparkles className="w-2.5 h-2.5 text-primary" />
              {product.isWeightBased ? "Sob Medida" : "Especialidade"}
            </span>

            {/* Selo de Indisponível */}
            {!isAvailable && (
              <div className="absolute inset-0 bg-background/60 backdrop-blur-[2px] flex items-center justify-center z-10">
                <span className="bg-foreground text-background text-xs font-bold uppercase tracking-wider py-1.5 px-3.5 rounded-full shadow-md">
                  Indisponível
                </span>
              </div>
            )}
          </div>

          {/* Informações do Produto */}
          <div>
            <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">
              Tânia Fabrícia
            </span>
            <h3 className="font-serif-title font-bold text-base sm:text-lg text-foreground mt-0.5 leading-snug">
              {formatProductName(product.name)}
            </h3>

            {product.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Adicionais */}
            <ProductAdditionals
              categoryId={product.category}
              initialAdditionals={selectedAdditionals}
              onAdditionalsChange={(additionals, total) => {
                setSelectedAdditionals(additionals);
                setAdditionalsTotalPrice(total);
              }}
            />
          </div>
        </div>

        {/* Rodapé de Preço e Ação */}
        <div className="pt-3.5 mt-3.5 border-t border-border/80 flex items-center justify-between gap-2">
          <div>
            <span
              className={`font-black text-base sm:text-lg block leading-tight ${
                isDark ? "text-[#D4AF37]" : "text-[#4F5A4A]"
              }`}
            >
              R$ {totalUnitPrice.toFixed(2).replace(".", ",")}
            </span>
            {additionalsTotalPrice > 0 && (
              <span className="text-[10px] text-muted-foreground block">
                Base R$ {product.price.toFixed(2).replace(".", ",")} + extras
              </span>
            )}
          </div>

          {product.isWeightBased ? (
            <>
              <Button
                type="button"
                className="px-4 py-2 h-9 rounded-xl bg-primary hover:opacity-90 text-primary-foreground font-bold text-xs transition-all shadow-sm flex items-center gap-1.5"
                onClick={() => setShowWeightOptions(true)}
                disabled={!isAvailable}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Opções</span>
              </Button>

              {showWeightOptions && (
                <WeightProductSelector
                  options={product.weightOptions || []}
                  selectedOptions={selectedWeightOptions}
                  disabledOptionIds={disabledOptionIds}
                  onToggleOption={(option) => {
                    setSelectedWeightOptions((prev) => {
                      const exists = prev.some((o) => o.id === option.id);
                      if (exists) return prev.filter((o) => o.id !== option.id);
                      return [...prev, option];
                    });
                  }}
                  onConfirm={(selectedOptions) => {
                    const addedIds = [];
                    selectedOptions.forEach((option) => {
                      const weight = option.weight;
                      onAddToCart(
                        {
                          id: option.id,
                          productId: product.id,
                          name: `${product.name} - ${weight / 1000 > 1 ? ` ${weight}kg` : ` ${weight}g`}`,
                          price: option.price,
                          weightKg: weight,
                          additionals: selectedAdditionals,
                          finalPrice: option.price + additionalsTotalPrice,
                          uniquePiece: true,
                          quantity: 1,
                          image_url: product.image_url,
                        },
                        1
                      );
                      addedIds.push(option.id);
                    });
                    if (typeof onDisableOptions === "function") {
                      onDisableOptions(product.id, addedIds);
                    }
                    setSelectedWeightOptions([]);
                  }}
                  onClose={() => setShowWeightOptions(false)}
                />
              )}
            </>
          ) : cartQuantity > 0 ? (
            <div className="flex items-center gap-1.5 bg-secondary border border-border rounded-xl p-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-lg hover:bg-primary/15 text-foreground"
                onClick={() =>
                  onUpdateQuantity(
                    {
                      ...product,
                      additionals: selectedAdditionals,
                      finalPrice: totalUnitPrice,
                    },
                    cartQuantity - 1
                  )
                }
                disabled={!isAvailable}
              >
                <Minus className="w-3.5 h-3.5 text-primary" />
              </Button>
              <span className="font-bold text-foreground min-w-5 text-center text-xs sm:text-sm">
                {cartQuantity}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-lg hover:bg-primary/15 text-foreground"
                onClick={() =>
                  onUpdateQuantity(
                    {
                      ...product,
                      additionals: selectedAdditionals,
                      finalPrice: totalUnitPrice,
                    },
                    cartQuantity + 1
                  )
                }
                disabled={!isAvailable}
              >
                <Plus className="w-3.5 h-3.5 text-primary" />
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                onAddToCart(
                  {
                    ...product,
                    additionals: selectedAdditionals,
                    finalPrice: totalUnitPrice,
                  },
                  1
                )
              }
              disabled={!isAvailable}
              className="px-4 py-2.5 rounded-xl bg-primary hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground font-bold text-xs transition-all shadow-sm flex items-center gap-1"
            >
              <span>+ Adicionar</span>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
