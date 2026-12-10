import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Search,
  Filter,
  ShoppingCart,
  Sparkles,
  Plus,
  Minus,
  Check,
  X,
  Package,
  ChevronLeft,
  ChevronRight,
  Images,
  ZoomIn,
} from "lucide-react";
import {
  ProductService,
  CategoryService,
  transformAPIProduct,
  transformAPICategory,
  getCachedProducts,
  setCachedProducts,
} from "@/components/api/services";
import { resolveImageUrl } from "@/utils/imageUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

function formatBRL(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value) || 0);
}

export default function Produtos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const deepLinkedOpenedRef = useRef(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get("categoria") || "todos"
  );
  const [sortBy, setSortBy] = useState("recentes");

  // Modal de detalhes e personalização
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [personalization, setPersonalization] = useState("");
  const [selectedOption, setSelectedOption] = useState(null);
  const [toastMsg, setToastMsg] = useState("");
  const [galleryImages, setGalleryImages] = useState([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!zoomOpen) return;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        setZoomOpen(false);
      } else if (e.key === "ArrowLeft" && galleryImages.length > 1) {
        setActiveImageIndex((idx) => (idx - 1 + galleryImages.length) % galleryImages.length);
      } else if (e.key === "ArrowRight" && galleryImages.length > 1) {
        setActiveImageIndex((idx) => (idx + 1) % galleryImages.length);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [zoomOpen, galleryImages.length]);

  useEffect(() => {
    const catParam = searchParams.get("categoria");
    if (catParam) {
      setSelectedCategory(catParam);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const CHUNK_SIZE = 12;
    const prodParam = searchParams.get("produto");

    const mergeUnique = (prevList, nextItems) => {
      const seen = new Map();
      for (const item of prevList) {
        seen.set(String(item.id), item);
      }
      for (const item of nextItems) {
        seen.set(String(item.id), item);
      }
      return Array.from(seen.values());
    };

    const tryOpenDeepLink = (list) => {
      if (!prodParam || deepLinkedOpenedRef.current) return;
      const found = list.find((p) => String(p.id) === String(prodParam));
      if (found) {
        deepLinkedOpenedRef.current = true;
        openProductModal(found);
      }
    };

    const loadCatalog = async () => {
      try {
        const cachedProds = getCachedProducts();
        if (cachedProds && cachedProds.isComplete && cachedProds.items.length > 0) {
          if (!active) return;
          setProducts(cachedProds.items);
          setLoading(false);
          setLoadingMore(false);
          tryOpenDeepLink(cachedProds.items);

          const catsRaw = await CategoryService.list().catch(() => []);
          if (!active) return;
          setCategories((Array.isArray(catsRaw) ? catsRaw : []).map(transformAPICategory));
          return;
        }

        setLoading(true);
        const [page1Raw, catsRaw] = await Promise.all([
          ProductService.list({ limit: CHUNK_SIZE, page: 1 }).catch(() => []),
          CategoryService.list().catch(() => []),
        ]);

        if (!active) return;

        const transformedCats = (Array.isArray(catsRaw) ? catsRaw : []).map(transformAPICategory);
        setCategories(transformedCats);

        let accumulated = (Array.isArray(page1Raw) ? page1Raw : [])
          .map(transformAPIProduct)
          .filter((p) => p.available !== 0);

        setProducts(accumulated);
        setLoading(false);
        tryOpenDeepLink(accumulated);

        if (!Array.isArray(page1Raw) || page1Raw.length < CHUNK_SIZE) {
          setCachedProducts(accumulated, true);
          return;
        }

        setCachedProducts(accumulated, false);
        setLoadingMore(true);

        let nextPage = 2;
        while (active && nextPage <= 25) {
          const chunkRaw = await ProductService.list({ limit: CHUNK_SIZE, page: nextPage }).catch(() => null);
          if (!active) return;

          if (!Array.isArray(chunkRaw) || chunkRaw.length === 0) {
            setCachedProducts(accumulated, true);
            break;
          }

          const nextItems = chunkRaw
            .map(transformAPIProduct)
            .filter((p) => p.available !== 0);

          accumulated = mergeUnique(accumulated, nextItems);
          setProducts(accumulated);
          tryOpenDeepLink(accumulated);

          if (chunkRaw.length < CHUNK_SIZE) {
            setCachedProducts(accumulated, true);
            break;
          }

          setCachedProducts(accumulated, false);
          nextPage += 1;
        }
      } catch (err) {
        console.error("Erro ao carregar catálogo:", err);
      } finally {
        if (active) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const categoryMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[String(c.id)] = c;
    });
    return map;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    let list = products.slice();

    if (selectedCategory !== "todos") {
      list = list.filter((p) => String(p.category) === String(selectedCategory));
    }

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      list = list.filter((p) =>
        p.search_text
          ? p.search_text.includes(q)
          : p.name?.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)
      );
    }

    if (sortBy === "menor_preco") {
      list.sort((a, b) => a.price - b.price);
    } else if (sortBy === "maior_preco") {
      list.sort((a, b) => b.price - a.price);
    } else {
      list.sort((a, b) => Number(b.id) - Number(a.id));
    }

    return list;
  }, [products, selectedCategory, searchTerm, sortBy]);

  const openProductModal = async (product) => {
    setSelectedProduct(product);
    setQuantity(1);
    setPersonalization("");
    setSelectedOption(
      product.isWeightBased && product.weightOptions?.length > 0
        ? product.weightOptions[0]
        : null
    );
    const initial = product.image_url ? [product.image_url] : [];
    setGalleryImages(initial);
    setActiveImageIndex(0);
    setZoomOpen(false);

    setLoadingGallery(true);
    try {
      const imgs = await ProductService.getImages(product.id);
      const list = imgs.map((i) => i.imagem).filter(Boolean);
      if (list.length > 0) {
        setGalleryImages(list);
      }
    } catch {
      // Mantem foto de capa inicial
    } finally {
      setLoadingGallery(false);
    }
  };

  const handleCategoryChange = (value) => {
    setSelectedCategory(value);
    if (value === "todos") {
      searchParams.delete("categoria");
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ categoria: value }, { replace: true });
    }
  };

  const handleAddToCart = () => {
    if (!selectedProduct) return;
    const stock = selectedProduct.stock;
    if (stock !== null && stock <= 0) return;

    const unitPrice = selectedOption ? selectedOption.price : selectedProduct.price;
    const itemName = selectedOption
      ? `${selectedProduct.name} (${selectedOption.description})`
      : selectedProduct.name;

    const existingCart = JSON.parse(localStorage.getItem("tania_fabricia_cart") || "[]");
    const newItem = {
      id: selectedProduct.id,
      product_id: selectedProduct.id,
      name: itemName,
      price: unitPrice,
      image_url: selectedProduct.image_url,
      quantity,
      personalization: personalization.trim(),
      additionals: [],
      stock: selectedProduct.stock,
    };

    const sameIndex = existingCart.findIndex(
      (i) =>
        i.id === newItem.id &&
        i.name === newItem.name &&
        (i.personalization || "") === (newItem.personalization || "")
    );

    if (sameIndex >= 0) {
      const nextQty = existingCart[sameIndex].quantity + quantity;
      existingCart[sameIndex].quantity =
        stock !== null && stock > 0 ? Math.min(nextQty, stock) : nextQty;
    } else {
      existingCart.push(newItem);
    }

    localStorage.setItem("tania_fabricia_cart", JSON.stringify(existingCart));
    window.dispatchEvent(new Event("cartUpdated"));

    setSelectedProduct(null);
    setToastMsg(`"${itemName}" adicionado ao carrinho!`);
    setTimeout(() => setToastMsg(""), 3000);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Toast de confirmação */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-primary text-primary-foreground px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-sm font-semibold animate-in fade-in slide-in-from-bottom-4">
          <Check className="w-4 h-4" />
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => navigate("/Carrinho")}
            className="ml-2 underline text-xs font-bold"
          >
            Ver carrinho
          </button>
        </div>
      )}

      {/* Cabeçalho da Página */}
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
          Nossos Produtos
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground mt-1.5">
          Descubra nossa coleção completa de bordados e toalhas artesanais
        </p>
      </div>

      {/* Barra de Filtros (idêntica ao print 2) */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-xs mb-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar produtos..."
            className="pl-10 rounded-xl bg-background"
          />
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={selectedCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="todos">Todas as Categorias</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full h-10 px-4 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="recentes">Mais Recentes</option>
            <option value="menor_preco">Menor Preço</option>
            <option value="maior_preco">Maior Preço</option>
          </select>
        </div>
      </div>

      {/* Contador */}
      <p className="text-xs sm:text-sm text-muted-foreground mb-5 flex flex-wrap items-center gap-2">
        <span>
          {loading
            ? "Carregando catálogo..."
            : `${filteredProducts.length} ${
                filteredProducts.length === 1 ? "produto encontrado" : "produtos encontrados"
              }`}
        </span>
        {loadingMore && !loading && (
          <span className="text-xs text-primary font-medium animate-pulse">
            • Carregando mais produtos...
          </span>
        )}
      </p>

      {/* Grid de Produtos */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center">
          <Package className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="font-bold text-lg text-foreground">Nenhum produto encontrado</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Tente limpar os filtros ou buscar por outro termo.
          </p>
          {(searchTerm || selectedCategory !== "todos") && (
            <Button
              variant="outline"
              className="mt-4 rounded-xl"
              onClick={() => {
                setSearchTerm("");
                handleCategoryChange("todos");
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((product) => {
            const imgUrl = product.resolved_image ?? resolveImageUrl(product.image_url);
            const cat = categoryMap[String(product.category)];
            const badgeText = cat?.slug || cat?.name || "";
            const outOfStock = product.stock !== null && product.stock <= 0;

            return (
              <div
                key={product.id}
                onClick={() => openProductModal(product)}
                className="group cursor-pointer bg-card border border-border hover:border-primary/40 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
              >
                <div className="aspect-square bg-muted overflow-hidden relative">
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <Sparkles className="w-10 h-10 opacity-30" />
                    </div>
                  )}
                  {outOfStock && (
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-semibold">
                      Esgotado
                    </span>
                  )}
                  {product.image_count > 1 && (
                    <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold backdrop-blur-xs inline-flex items-center gap-1">
                      <Images className="w-3 h-3" />
                      {product.image_count} fotos
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    {badgeText && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-secondary text-primary text-[11px] font-semibold mb-2">
                        {badgeText}
                      </span>
                    )}
                    <h3 className="font-bold text-base text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                      {product.name}
                    </h3>
                    {product.description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {product.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-lg font-extrabold text-primary block leading-none">
                        {formatBRL(product.price)}
                      </span>
                      {product.stock !== null && product.stock > 0 && (
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          {product.stock} {product.stock === 1 ? "unidade" : "unidades"} em estoque
                        </span>
                      )}
                    </div>
                    <Button
                      size="sm"
                      disabled={outOfStock}
                      className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        openProductModal(product);
                      }}
                    >
                      <ShoppingCart className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Detalhes / Personalização do Produto */}
      <Dialog
        open={!!selectedProduct}
        onOpenChange={(open) => {
          if (!open && !zoomOpen) {
            setSelectedProduct(null);
          }
        }}
      >
        <DialogContent
          onInteractOutside={(e) => {
            if (zoomOpen) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (zoomOpen) {
              e.preventDefault();
              setZoomOpen(false);
            }
          }}
          className="max-w-lg rounded-3xl p-0 overflow-hidden bg-card border-border"
        >
          {selectedProduct && (
            <div className="max-h-[90vh] overflow-y-auto">
              {/* Galeria Principal */}
              <div className="bg-muted">
                <div
                  className={`aspect-[4/3] relative overflow-hidden group ${
                    resolveImageUrl(galleryImages[activeImageIndex] || selectedProduct.image_url)
                      ? "cursor-zoom-in"
                      : ""
                  }`}
                  onClick={() => {
                    if (resolveImageUrl(galleryImages[activeImageIndex] || selectedProduct.image_url)) {
                      setZoomOpen(true);
                    }
                  }}
                >
                  {resolveImageUrl(galleryImages[activeImageIndex] || selectedProduct.image_url) ? (
                    <img
                      src={resolveImageUrl(galleryImages[activeImageIndex] || selectedProduct.image_url)}
                      alt={selectedProduct.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Sparkles className="w-12 h-12 text-primary/30" />
                    </div>
                  )}

                  {galleryImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIndex((idx) => (idx - 1 + galleryImages.length) % galleryImages.length);
                        }}
                        aria-label="Foto anterior"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center shadow-md transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIndex((idx) => (idx + 1) % galleryImages.length);
                        }}
                        aria-label="Próxima foto"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center shadow-md transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <span className="absolute top-3 right-12 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-semibold">
                        {activeImageIndex + 1} / {galleryImages.length}
                      </span>
                    </>
                  )}

                  {resolveImageUrl(galleryImages[activeImageIndex] || selectedProduct.image_url) && (
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-xs">
                      <ZoomIn className="w-3.5 h-3.5" />
                      Ampliar
                    </span>
                  )}
                </div>

                {/* Miniaturas da Galeria */}
                {(galleryImages.length > 1 || loadingGallery) && (
                  <div className="px-4 py-2.5 bg-card border-b border-border flex items-center gap-2 overflow-x-auto hide-scrollbar">
                    {galleryImages.map((img, idx) => (
                      <button
                        key={`${idx}-${img.slice(0, 12)}`}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                          idx === activeImageIndex
                            ? "border-primary ring-2 ring-primary/25"
                            : "border-border opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={resolveImageUrl(img)}
                          alt={`${selectedProduct.name} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-6 space-y-5">
                <DialogHeader className="text-left">
                  <DialogTitle className="text-xl font-extrabold text-foreground">
                    {selectedProduct.name}
                  </DialogTitle>
                  {selectedProduct.description && (
                    <DialogDescription className="text-sm text-muted-foreground mt-1 whitespace-pre-line">
                      {selectedProduct.description}
                    </DialogDescription>
                  )}
                </DialogHeader>

                <div className="flex items-center justify-between">
                  <span className="text-2xl font-extrabold text-primary">
                    {formatBRL(selectedOption ? selectedOption.price : selectedProduct.price)}
                  </span>
                  {selectedProduct.stock !== null && (
                    <span
                      className={`text-xs font-semibold px-3 py-1 rounded-full ${
                        selectedProduct.stock > 0
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-destructive/10 text-destructive"
                      }`}
                    >
                      {selectedProduct.stock > 0
                        ? `${selectedProduct.stock} em estoque`
                        : "Esgotado"}
                    </span>
                  )}
                </div>

                {/* Variações (Subprodutos) */}
                {selectedProduct.isWeightBased && selectedProduct.weightOptions?.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Selecione a opção / tamanho
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedProduct.weightOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedOption(opt)}
                          className={`p-3 rounded-xl border text-left text-xs font-semibold transition-all ${
                            selectedOption?.id === opt.id
                              ? "border-primary bg-secondary text-primary"
                              : "border-border hover:bg-muted"
                          }`}
                        >
                          <div className="truncate">{opt.description}</div>
                          <div className="font-extrabold mt-0.5">{formatBRL(opt.price)}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Personalização (ex: nome/cor para bordar) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    Personalização do bordado (opcional)
                  </label>
                  <Textarea
                    value={personalization}
                    onChange={(e) => setPersonalization(e.target.value)}
                    placeholder="Ex.: Bordar o nome 'Maria Clara', cor da linha rosa bebê, detalhes desejados..."
                    className="rounded-xl resize-none text-sm"
                    rows={2}
                    maxLength={280}
                  />
                </div>

                {/* Quantidade + Botão Adicionar */}
                <div className="flex items-center gap-3 pt-2">
                  <div className="flex items-center border border-border rounded-xl bg-background">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 hover:bg-muted rounded-l-xl"
                      aria-label="Diminuir quantidade"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-4 font-bold text-sm">{quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) =>
                          selectedProduct.stock !== null && selectedProduct.stock > 0
                            ? Math.min(selectedProduct.stock, q + 1)
                            : q + 1
                        )
                      }
                      className="p-2.5 hover:bg-muted rounded-r-xl"
                      aria-label="Aumentar quantidade"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <Button
                    type="button"
                    disabled={selectedProduct.stock !== null && selectedProduct.stock <= 0}
                    onClick={handleAddToCart}
                    className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
                  >
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    {selectedProduct.stock !== null && selectedProduct.stock <= 0
                      ? "Produto Esgotado"
                      : `Adicionar • ${formatBRL(
                          (selectedOption ? selectedOption.price : selectedProduct.price) * quantity
                        )}`}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Lightbox de Zoom (Dialog aninhado para não ser bloqueado pelo pointer-events: none do Radix) */}
      <DialogPrimitive.Root
        open={zoomOpen && !!selectedProduct}
        onOpenChange={(open) => setZoomOpen(open)}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/92 backdrop-blur-sm" />
          <DialogPrimitive.Content
            onClick={() => setZoomOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 outline-none"
          >
            <DialogPrimitive.Title className="sr-only">
              Visualização ampliada de {selectedProduct?.name}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Use as setas para navegar entre as fotos ou clique em fechar.
            </DialogPrimitive.Description>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomOpen(false);
              }}
              aria-label="Fechar zoom"
              className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((idx) => (idx - 1 + galleryImages.length) % galleryImages.length);
                  }}
                  aria-label="Foto anterior"
                  className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((idx) => (idx + 1) % galleryImages.length);
                  }}
                  aria-label="Próxima foto"
                  className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            <div className="flex flex-col items-center gap-3 max-w-[92vw]" onClick={(e) => e.stopPropagation()}>
              <img
                src={resolveImageUrl(galleryImages[activeImageIndex] || selectedProduct?.image_url)}
                alt={selectedProduct?.name || "Imagem ampliada"}
                className="max-h-[78vh] max-w-[90vw] object-contain rounded-xl shadow-2xl select-none"
              />
              {galleryImages.length > 1 && (
                <>
                  <span className="px-3 py-1 rounded-full bg-white/15 text-white text-xs font-semibold">
                    {activeImageIndex + 1} / {galleryImages.length}
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-2">
                    {galleryImages.map((img, idx) => (
                      <button
                        key={`zoom-thumb-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                          idx === activeImageIndex
                            ? "border-primary ring-2 ring-primary/40"
                            : "border-white/25 opacity-70 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={resolveImageUrl(img)}
                          alt={`Miniatura ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
