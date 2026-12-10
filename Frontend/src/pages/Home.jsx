import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles, Tag, ShoppingBag, Images } from "lucide-react";
import { CategoryService, ProductService, transformAPICategory, transformAPIProduct } from "@/components/api/services";
import { resolveImageUrl } from "@/utils/imageUtils";

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [catsRaw, prodsRaw] = await Promise.all([
          CategoryService.list().catch(() => []),
          ProductService.list({ limit: 4, page: 1 }).catch(() => []),
        ]);

        const cats = (Array.isArray(catsRaw) ? catsRaw : [])
          .map(transformAPICategory);
        const prods = (Array.isArray(prodsRaw) ? prodsRaw : [])
          .map(transformAPIProduct)
          .filter((p) => p.available !== 0);

        setCategories(cats);
        setFeaturedProducts(prods.slice(0, 4));
      } catch (err) {
        console.error("Erro ao carregar página inicial:", err);
      } finally {
        setLoading(false);
      }
    };

    loadHomeData();
  }, []);

  return (
    <div className="w-full">
      {/* Hero Principal (fiel ao layout Tânia Fabrícia) */}
      <section className="relative overflow-hidden bg-gradient-to-b from-pink-100/75 via-rose-50/50 to-background dark:from-primary/15 dark:via-background dark:to-background py-20 sm:py-28 px-4 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center justify-center text-primary mb-5">
            <Sparkles className="w-8 h-8 stroke-[1.75]" />
          </div>

          <h1 className="font-serif-title text-4xl sm:text-6xl font-extrabold tracking-tight text-foreground leading-[1.12]">
            Costura Criativa
            <span className="block text-primary mt-1">Feitos com Amor</span>
          </h1>

          <p className="mt-5 text-sm sm:text-base text-muted-foreground max-w-xl mx-auto leading-relaxed">
            Transforme sua casa com toalhas e bordados exclusivos, cuidadosamente criados à mão com técnicas tradicionais.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/Produtos"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-lg shadow-primary/25 transition-all"
            >
              <span>Ver Produtos</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/Rastrear"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-card hover:bg-secondary border border-border text-foreground font-semibold text-sm transition-all"
            >
              <span>Rastrear Pedido</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Explore por Categoria */}
      <section className="max-w-6xl mx-auto px-4 py-14">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground">
            Explore por Categoria
          </h2>
          <p className="text-sm text-muted-foreground mt-1.5">
            Encontre o produto perfeito para sua casa
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="text-center py-10 bg-card border border-border rounded-2xl">
            <Tag className="w-8 h-8 text-primary/60 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              Nenhuma categoria cadastrada ainda. Confira todos os nossos produtos!
            </p>
            <Link
              to="/Produtos"
              className="inline-flex items-center gap-1.5 mt-3 text-sm font-semibold text-primary hover:underline"
            >
              Ir para Produtos <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((cat) => {
              const imgUrl = resolveImageUrl(cat.image);
              return (
                <Link
                  key={cat.id}
                  to={`/Produtos?categoria=${cat.id}`}
                  className="group bg-card border border-border hover:border-primary/40 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                >
                  {imgUrl ? (
                    <div className="h-44 w-full overflow-hidden bg-muted">
                      <img
                        src={imgUrl}
                        alt={cat.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  ) : (
                    <div className="h-32 w-full bg-gradient-to-br from-secondary via-pink-50 to-background flex items-center justify-center">
                      <Sparkles className="w-8 h-8 text-primary/60" />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors">
                        {cat.name}
                      </h3>
                      {cat.description && (
                        <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">
                          {cat.description}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary mt-4">
                      Explorar categoria <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Destaques do Ateliê */}
      {featuredProducts.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pb-16">
          <div className="flex items-end justify-between mb-6 gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-foreground">Peças em Destaque</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Criações recentes do nosso ateliê
              </p>
            </div>
            <Link
              to="/Produtos"
              className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Ver todos <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredProducts.map((product) => {
              const imgUrl = product.resolved_image ?? resolveImageUrl(product.image_url);
              const outOfStock = product.stock !== null && product.stock <= 0;
              return (
                <Link
                  key={product.id}
                  to={`/Produtos?produto=${product.id}`}
                  className="group bg-card border border-border hover:border-primary/40 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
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
                        <ShoppingBag className="w-10 h-10 opacity-30" />
                      </div>
                    )}
                    {outOfStock && (
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-semibold">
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
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <h3 className="font-bold text-sm text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                      {product.name}
                    </h3>
                    <p className="text-primary font-extrabold text-base mt-2">
                      {new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(product.price)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
