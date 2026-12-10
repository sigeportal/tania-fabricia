import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  FolderPlus, 
  Scissors, 
  Check, 
  X, 
  Image as ImageIcon,
  DollarSign,
  Layers,
  Power,
  Upload,
  Loader2,
  Sparkles,
  Link as LinkIcon,
  Star,
  ChevronLeft,
  ChevronRight,
  Images
} from 'lucide-react';
import AdminLayout from '@/components/admin/AdminLayout';
import { AdminCatalogService } from '@/services/adminCatalog';
import { formatCurrency } from '@/services/adminOrders';
import { slugifyCategory } from '@/services/storeSettings';
import { resolveImageUrl, resizeImageFile, formatBytes, extractRawBase64 } from '@/utils/imageUtils';

const MAX_PRODUCT_IMAGES = 6;

export default function AdminCardapio() {
  const [activeTab, setActiveTab] = useState('produtos'); // 'produtos' | 'categorias'
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // Modais de Edição/Criação
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isProcessingProductImage, setIsProcessingProductImage] = useState(false);
  const [productImageStats, setProductImageStats] = useState(null);
  const [showManualProductImageInput, setShowManualProductImageInput] = useState(false);
  const [productImages, setProductImages] = useState([]);
  const [loadingProductImages, setLoadingProductImages] = useState(false);
  const [manualImageInput, setManualImageInput] = useState('');
  const productFileInputRef = useRef(null);

  const [productForm, setProductForm] = useState({
    nome: '',
    valor: '',
    codCategoria: 1,
    descricao: '',
    imagem: '',
    estado: 1,
    estoque: 1,
    peso_g: 300,
    comprimento_cm: 20,
    largura_cm: 15,
    altura_cm: 6,
  });

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [isProcessingCategoryImage, setIsProcessingCategoryImage] = useState(false);
  const [categoryImageStats, setCategoryImageStats] = useState(null);
  const categoryFileInputRef = useRef(null);

  const [categoryForm, setCategoryForm] = useState({
    nome: '',
    slug: '',
    descricao: '',
    estado: 1,
    imagem: '',
  });

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [prods, cats] = await Promise.all([
        AdminCatalogService.getProducts(),
        AdminCatalogService.getCategories(),
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      console.error('Erro ao carregar cardápio:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Produtos filtrados
  const filteredProducts = useMemo(() => {
    return products.filter((prod) => {
      const matchesSearch =
        (prod.nome && prod.nome.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (prod.descricao && prod.descricao.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesCat =
        selectedCategory === 'ALL' || String(prod.codCategoria) === String(selectedCategory);
      return matchesSearch && matchesCat;
    });
  }, [products, searchTerm, selectedCategory]);

  // Handlers para Produto
  const handleOpenProductModal = async (product = null) => {
    setProductImageStats(null);
    setShowManualProductImageInput(false);
    setManualImageInput('');
    if (product) {
      setEditingProduct(product);
      setProductForm({
        codigo: product.codigo,
        nome: product.nome || '',
        valor: product.valor || '',
        codCategoria: product.codCategoria || (categories[0]?.codigo ?? 1),
        descricao: product.descricao || '',
        imagem: product.imagem || '',
        estado: product.estado !== undefined ? product.estado : 1,
        estoque: product.estoque !== undefined ? product.estoque : 1,
        peso_g: product.peso_g || 300,
        comprimento_cm: product.comprimento_cm || 20,
        largura_cm: product.largura_cm || 15,
        altura_cm: product.altura_cm || 6,
      });
      setProductImages(product.imagem ? [product.imagem] : []);
      setProductModalOpen(true);

      setLoadingProductImages(true);
      try {
        const imgs = await AdminCatalogService.getProductImages(product.codigo);
        const list = imgs.map((i) => i.imagem).filter(Boolean).slice(0, MAX_PRODUCT_IMAGES);
        if (list.length > 0) {
          setProductImages(list);
          setProductForm((prev) => ({ ...prev, imagem: list[0] }));
        }
      } finally {
        setLoadingProductImages(false);
      }
    } else {
      setEditingProduct(null);
      setProductImages([]);
      setLoadingProductImages(false);
      setProductForm({
        nome: '',
        valor: '',
        codCategoria: categories[0]?.codigo ?? 1,
        descricao: '',
        imagem: '',
        estado: 1,
        estoque: 1,
        peso_g: 300,
        comprimento_cm: 20,
        largura_cm: 15,
        altura_cm: 6,
      });
      setProductModalOpen(true);
    }
  };

  // Handler de seleção múltipla e resize de imagens do Produto
  const handleProductImageSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = MAX_PRODUCT_IMAGES - productImages.length;
    if (remaining <= 0) {
      alert(`Limite máximo de ${MAX_PRODUCT_IMAGES} fotos por produto atingido.`);
      if (productFileInputRef.current) productFileInputRef.current.value = '';
      return;
    }

    const selectedFiles = files.slice(0, remaining);
    if (files.length > remaining) {
      alert(`Você pode adicionar mais ${remaining} foto(s) (máximo de ${MAX_PRODUCT_IMAGES} por produto).`);
    }

    try {
      setIsProcessingProductImage(true);
      const newImages = [];
      let lastStats = null;

      for (const file of selectedFiles) {
        if (!file.type.startsWith('image/')) {
          continue;
        }
        const result = await resizeImageFile(file, {
          maxWidth: 800,
          maxHeight: 800,
          quality: 0.82,
        });
        newImages.push(result.rawBase64);
        lastStats = {
          originalSize: result.originalSize,
          newSize: result.newSize,
          width: result.width,
          height: result.height,
        };
      }

      if (newImages.length > 0) {
        setProductImages((prev) => {
          const next = [...prev, ...newImages].slice(0, MAX_PRODUCT_IMAGES);
          setProductForm((formPrev) => ({ ...formPrev, imagem: next[0] || '' }));
          return next;
        });
        if (lastStats) setProductImageStats(lastStats);
      }
    } catch (err) {
      console.error('Erro ao redimensionar imagem:', err);
      alert(`Falha ao processar imagem: ${err.message}`);
    } finally {
      setIsProcessingProductImage(false);
      if (productFileInputRef.current) {
        productFileInputRef.current.value = '';
      }
    }
  };

  const handleSetCoverImage = (idx) => {
    setProductImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const next = [...prev];
      const [chosen] = next.splice(idx, 1);
      next.unshift(chosen);
      setProductForm((formPrev) => ({ ...formPrev, imagem: next[0] || '' }));
      return next;
    });
  };

  const handleMoveImage = (idx, dir) => {
    setProductImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      setProductForm((formPrev) => ({ ...formPrev, imagem: next[0] || '' }));
      return next;
    });
  };

  const handleRemoveImageAt = (idx) => {
    setProductImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setProductForm((formPrev) => ({ ...formPrev, imagem: next[0] || '' }));
      return next;
    });
    setProductImageStats(null);
  };

  const handleAddManualImage = () => {
    const trimmed = manualImageInput.trim();
    if (!trimmed) return;
    if (productImages.length >= MAX_PRODUCT_IMAGES) {
      alert(`Limite máximo de ${MAX_PRODUCT_IMAGES} fotos por produto atingido.`);
      return;
    }
    const cleaned =
      !trimmed.startsWith('http://') && !trimmed.startsWith('https://')
        ? extractRawBase64(trimmed)
        : trimmed;
    setProductImages((prev) => {
      const next = [...prev, cleaned].slice(0, MAX_PRODUCT_IMAGES);
      setProductForm((formPrev) => ({ ...formPrev, imagem: next[0] || '' }));
      return next;
    });
    setManualImageInput('');
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.nome.trim() || !productForm.valor) {
      alert('Por favor informe o nome e o preço do item.');
      return;
    }

    try {
      const cleanedImages = productImages
        .map((img) => {
          const t = String(img || '').trim();
          if (!t) return '';
          return !t.startsWith('http://') && !t.startsWith('https://')
            ? extractRawBase64(t)
            : t;
        })
        .filter(Boolean)
        .slice(0, MAX_PRODUCT_IMAGES);

      let imagemParaSalvar = cleanedImages[0] || '';

      let savedResp = null;
      if (editingProduct) {
        savedResp = await AdminCatalogService.updateProduct({
          ...productForm,
          imagem: imagemParaSalvar,
          codigo: editingProduct.codigo,
        });
      } else {
        savedResp = await AdminCatalogService.createProduct({
          ...productForm,
          imagem: imagemParaSalvar,
        });
      }

      const savedId = editingProduct
        ? editingProduct.codigo
        : savedResp?.codigo || savedResp?.Codigo;
      if (Number(savedId) > 0) {
        await AdminCatalogService.saveProductImages(Number(savedId), cleanedImages);
      }

      setProductModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Erro ao salvar produto: ${err.message}`);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Tem certeza que deseja excluir este produto do catálogo?')) return;
    try {
      await AdminCatalogService.deleteProduct(id);
      loadData();
    } catch (err) {
      alert(`Erro ao excluir produto: ${err.message}`);
    }
  };

  const handleToggleProductStatus = async (product) => {
    const nextState = product.estado === 1 ? 0 : 1;
    try {
      await AdminCatalogService.updateProduct({
        ...product,
        estado: nextState,
      });
      setProducts((prev) =>
        prev.map((p) => (p.codigo === product.codigo ? { ...p, estado: nextState } : p))
      );
    } catch (err) {
      alert(`Erro ao alterar status: ${err.message}`);
    }
  };

  // Handlers para Categoria
  const handleOpenCategoryModal = (cat = null) => {
    setCategoryImageStats(null);
    if (cat) {
      setEditingCategory(cat);
      setCategoryForm({
        nome: cat.nome || '',
        slug: cat.slug || slugifyCategory(cat.nome || ''),
        descricao: cat.descricao || '',
        estado: cat.estado !== undefined ? cat.estado : 1,
        imagem: cat.imagem || '',
      });
    } else {
      setEditingCategory(null);
      setCategoryForm({
        nome: '',
        slug: '',
        descricao: '',
        estado: 1,
        imagem: '',
      });
    }
    setCategoryModalOpen(true);
  };

  const handleCategoryImageSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Por favor selecione um arquivo de imagem válido.');
      return;
    }

    try {
      setIsProcessingCategoryImage(true);
      const result = await resizeImageFile(file, {
        maxWidth: 500,
        maxHeight: 500,
        quality: 0.82,
      });

      setCategoryForm((prev) => ({
        ...prev,
        imagem: result.rawBase64,
      }));

      setCategoryImageStats({
        originalSize: result.originalSize,
        newSize: result.newSize,
        width: result.width,
        height: result.height,
      });
    } catch (err) {
      console.error('Erro ao redimensionar imagem da categoria:', err);
      alert(`Falha ao processar imagem: ${err.message}`);
    } finally {
      setIsProcessingCategoryImage(false);
      if (categoryFileInputRef.current) {
        categoryFileInputRef.current.value = '';
      }
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.nome.trim()) {
      alert('Informe o nome da categoria.');
      return;
    }

    try {
      let imagemParaSalvar = categoryForm.imagem ? categoryForm.imagem.trim() : '';
      if (imagemParaSalvar && !imagemParaSalvar.startsWith('http://') && !imagemParaSalvar.startsWith('https://')) {
        imagemParaSalvar = extractRawBase64(imagemParaSalvar);
      }

      const finalSlug = categoryForm.slug.trim() || slugifyCategory(categoryForm.nome);

      if (editingCategory) {
        await AdminCatalogService.updateCategory({
          codigo: editingCategory.codigo,
          nome: categoryForm.nome,
          slug: finalSlug,
          descricao: categoryForm.descricao || '',
          estado: categoryForm.estado !== undefined ? Number(categoryForm.estado) : 1,
          imagem: imagemParaSalvar,
        });
      } else {
        await AdminCatalogService.createCategory({
          ...categoryForm,
          slug: finalSlug,
          imagem: imagemParaSalvar,
        });
      }
      setCategoryModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Erro ao salvar categoria: ${err.message}`);
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('Tem certeza que deseja excluir esta categoria?')) return;
    try {
      await AdminCatalogService.deleteCategory(id);
      loadData();
    } catch (err) {
      alert(`Erro ao excluir categoria: ${err.message}`);
    }
  };

  return (
    <AdminLayout onRefresh={loadData} isRefreshing={isLoading}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-foreground">
              Gerenciar Produtos &amp; Categorias
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Cadastre peças artesanais, controle estoque e organize categorias da loja
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'produtos' ? (
              <button
                onClick={() => handleOpenProductModal()}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 shadow transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Novo Produto</span>
              </button>
            ) : (
              <button
                onClick={() => handleOpenCategoryModal()}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 shadow transition-all"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Nova Categoria</span>
              </button>
            )}
          </div>
        </div>

        {/* Abas */}
        <div className="flex items-center gap-2 border-b border-border">
          <button
            onClick={() => setActiveTab('produtos')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'produtos'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Scissors className="w-4 h-4" />
            <span>Produtos ({products.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('categorias')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'categorias'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Categorias ({categories.length})</span>
          </button>
        </div>

        {/* Conteúdo Aba: Produtos */}
        {activeTab === 'produtos' && (
          <div className="space-y-4">
            {/* Barra de Filtros */}
            <div className="p-4 rounded-2xl border border-border bg-card shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Buscar produto por nome ou descrição..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="w-full md:w-auto">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full md:w-auto px-3 py-2 rounded-xl border border-border bg-background text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="ALL">Todas as Categorias</option>
                  {categories.map((c) => (
                    <option key={c.codigo} value={c.codigo}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Grid de Produtos */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {isLoading ? (
                <div className="col-span-full py-12 text-center text-xs text-muted-foreground animate-pulse">
                  Carregando produtos do catálogo...
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="col-span-full py-12 text-center text-xs text-muted-foreground italic border border-dashed border-border rounded-2xl">
                  Nenhum produto encontrado.
                </div>
              ) : (
                filteredProducts.map((p) => {
                  const catNome = categories.find((c) => c.codigo === p.codCategoria)?.nome || 'Geral';
                  const isAtivo = p.estado === 1;
                  const imgSrc = resolveImageUrl(p.imagem);

                  return (
                    <div
                      key={p.codigo}
                      className="rounded-2xl border border-border bg-card shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
                    >
                      {/* Topo do Card com Imagem e Status */}
                      <div>
                        <div className="h-40 w-full bg-muted/40 relative overflow-hidden flex items-center justify-center">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={p.nome}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-muted/30 text-muted-foreground/40 gap-1.5">
                              <Scissors className="w-8 h-8" />
                              <span className="text-[10px] font-semibold">Sem foto</span>
                            </div>
                          )}
                          <span
                            className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold border backdrop-blur-md ${
                              isAtivo
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/30'
                            }`}
                          >
                            {isAtivo ? 'Disponível' : 'Pausado'}
                          </span>
                          {Number(p.qtd_imagens) > 1 && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold backdrop-blur-xs inline-flex items-center gap-1">
                              <Images className="w-3 h-3" />
                              {p.qtd_imagens}
                            </span>
                          )}
                        </div>

                        <div className="p-4 space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                            {catNome}
                          </span>
                          <h4 className="font-extrabold text-sm text-foreground leading-snug">
                            {p.nome}
                          </h4>
                          {p.descricao && (
                            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                              {p.descricao}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Rodapé com Preço, Estoque e Ações */}
                      <div className="p-4 pt-3 border-t border-border/50 mt-2 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-base text-primary block leading-none">
                            {formatCurrency(p.valor)}
                          </span>
                          <span className="text-[11px] text-muted-foreground font-semibold mt-1 block">
                            Estoque: {p.estoque !== undefined ? p.estoque : 0}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleToggleProductStatus(p)}
                            title={isAtivo ? 'Pausar item no delivery' : 'Reativar item'}
                            className={`p-1.5 rounded-lg border text-xs transition-colors ${
                              isAtivo
                                ? 'border-border hover:bg-rose-500/10 hover:text-rose-500 text-muted-foreground'
                                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenProductModal(p)}
                            title="Editar Produto"
                            className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground transition-colors"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.codigo)}
                            title="Excluir Produto"
                            className="p-1.5 rounded-lg border border-border hover:bg-rose-500/10 hover:text-rose-500 hover:border-rose-500/30 text-muted-foreground transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Conteúdo Aba: Categorias */}
        {activeTab === 'categorias' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((c) => {
              const count = products.filter((p) => p.codCategoria === c.codigo).length;
              const catImg = resolveImageUrl(c.imagem);

              return (
                <div
                  key={c.codigo}
                  className="p-4 rounded-2xl border border-border bg-card shadow-sm flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold overflow-hidden border border-border">
                      {catImg ? (
                        <img src={catImg} alt={c.nome} className="w-full h-full object-cover" />
                      ) : (
                        <Layers className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm text-foreground">{c.nome}</h4>
                        {c.slug && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {c.slug}
                          </span>
                        )}
                      </div>
                      {c.descricao && (
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {c.descricao}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground mt-0.5">{count} produtos vinculados</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenCategoryModal(c)}
                      className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteCategory(c.codigo)}
                      className="p-1.5 rounded-lg border border-border hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal de Criação / Edição de Produto */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden my-6">
            <div className="flex items-center justify-between p-5 border-b border-border bg-muted/20">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Scissors className="w-4 h-4 text-primary" />
                {editingProduct ? 'Editar Produto' : 'Novo Produto'}
              </h3>
              <button
                onClick={() => setProductModalOpen(false)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-muted-foreground">Nome do Produto</label>
                <input
                  type="text"
                  required
                  value={productForm.nome}
                  onChange={(e) => setProductForm({ ...productForm, nome: e.target.value })}
                  placeholder="Ex: Kit Toalha de Lavabo e Necessaire"
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-muted-foreground">Preço (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={productForm.valor}
                    onChange={(e) => setProductForm({ ...productForm, valor: e.target.value })}
                    placeholder="49.99"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-muted-foreground">Estoque</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={productForm.estoque}
                    onChange={(e) => setProductForm({ ...productForm, estoque: Number(e.target.value) })}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-muted-foreground">Categoria</label>
                  <select
                    value={productForm.codCategoria}
                    onChange={(e) => setProductForm({ ...productForm, codCategoria: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    {categories.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-muted-foreground">Descrição &amp; Medidas</label>
                <textarea
                  rows={2}
                  value={productForm.descricao}
                  onChange={(e) => setProductForm({ ...productForm, descricao: e.target.value })}
                  placeholder="Ex: Toalha de lavabo 45x27 cm, necessaire 11x16 cm, bordado artesanal..."
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              {/* Dimensões para cálculo de frete nos Correios */}
              <div className="space-y-2 pt-2 border-t border-border/50">
                <label className="text-[11px] font-bold uppercase text-muted-foreground block">
                  Embalagem para Frete Correios (opcional — padrão: 300g, 20×15×6 cm)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground">Peso (g)</label>
                    <input
                      type="number"
                      min="50"
                      max="30000"
                      value={productForm.peso_g}
                      onChange={(e) => setProductForm({ ...productForm, peso_g: Number(e.target.value) })}
                      placeholder="300"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground">Comp. (cm)</label>
                    <input
                      type="number"
                      min="15"
                      max="100"
                      value={productForm.comprimento_cm}
                      onChange={(e) => setProductForm({ ...productForm, comprimento_cm: Number(e.target.value) })}
                      placeholder="20"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground">Larg. (cm)</label>
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={productForm.largura_cm}
                      onChange={(e) => setProductForm({ ...productForm, largura_cm: Number(e.target.value) })}
                      placeholder="15"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground">Alt. (cm)</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={productForm.altura_cm}
                      onChange={(e) => setProductForm({ ...productForm, altura_cm: Number(e.target.value) })}
                      placeholder="6"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                </div>
              </div>

              {/* SELEÇÃO E GALERIA DE FOTOS DO PRODUTO (ATÉ 6 FOTOS) */}
              <div className="space-y-2.5 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-primary" />
                    Galeria de Fotos ({productImages.length}/{MAX_PRODUCT_IMAGES})
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowManualProductImageInput(!showManualProductImageInput)}
                    className="text-[11px] text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors"
                  >
                    <LinkIcon className="w-3 h-3" />
                    {showManualProductImageInput ? 'Ocultar URL/Base64 manual' : 'Inserir URL/Base64 manual'}
                  </button>
                </div>

                {/* Input Invisível para upload múltiplo de arquivos */}
                <input
                  ref={productFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleProductImageSelect}
                  className="hidden"
                />

                <div className="rounded-2xl border-2 border-dashed border-border bg-muted/20 p-3.5 space-y-3 transition-all">
                  {loadingProductImages ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      <span>Carregando fotos da galeria...</span>
                    </div>
                  ) : productImages.length > 0 ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {productImages.map((imgItem, idx) => (
                          <div
                            key={`${idx}-${imgItem.slice(0, 16)}`}
                            className={`rounded-xl border overflow-hidden bg-background shadow-xs flex flex-col ${
                              idx === 0 ? 'border-primary ring-2 ring-primary/20' : 'border-border'
                            }`}
                          >
                            <div className="aspect-square relative bg-muted overflow-hidden">
                              <img
                                src={resolveImageUrl(imgItem)}
                                alt={`Foto ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              {idx === 0 && (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-primary text-primary-foreground text-[10px] font-bold inline-flex items-center gap-1 shadow-xs">
                                  <Star className="w-2.5 h-2.5 fill-current" />
                                  Capa
                                </span>
                              )}
                            </div>
                            <div className="p-1.5 flex items-center justify-between gap-1 bg-card border-t border-border/60">
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveImage(idx, -1)}
                                  title="Mover para esquerda"
                                  className="p-1 rounded hover:bg-muted disabled:opacity-30"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === productImages.length - 1}
                                  onClick={() => handleMoveImage(idx, 1)}
                                  title="Mover para direita"
                                  className="p-1 rounded hover:bg-muted disabled:opacity-30"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="flex items-center gap-1">
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetCoverImage(idx)}
                                    title="Definir como Capa"
                                    className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary text-primary hover:bg-secondary/80"
                                  >
                                    Capa
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveImageAt(idx)}
                                  title="Excluir foto"
                                  className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                        <button
                          type="button"
                          disabled={isProcessingProductImage || productImages.length >= MAX_PRODUCT_IMAGES}
                          onClick={() => productFileInputRef.current?.click()}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                        >
                          {isProcessingProductImage ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {isProcessingProductImage
                              ? 'Otimizando fotos...'
                              : productImages.length >= MAX_PRODUCT_IMAGES
                              ? 'Limite de 6 fotos atingido'
                              : 'Adicionar Fotos'}
                          </span>
                        </button>

                        {productImageStats && (
                          <span className="text-[11px] text-muted-foreground">
                            Última otimização: {productImageStats.width}×{productImageStats.height}px (
                            {formatBytes(productImageStats.newSize)})
                          </span>
                        )}
                      </div>
                    </>
                  ) : isProcessingProductImage ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-primary animate-pulse">
                      <Loader2 className="w-7 h-7 animate-spin" />
                      <span className="text-xs font-bold">Redimensionando e otimizando imagens...</span>
                    </div>
                  ) : (
                    <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-foreground">
                          Selecione até {MAX_PRODUCT_IMAGES} fotos do produto
                        </p>
                        <p className="text-[11px] text-muted-foreground max-w-xs">
                          Você pode escolher várias fotos de uma vez. O app otimiza para até <strong>800×800px</strong> em JPEG leve.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => productFileInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 shadow transition-all"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Selecionar Fotos...</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Campo manual para adicionar URL ou Base64 na galeria */}
                {showManualProductImageInput && (
                  <div className="space-y-1.5 pt-1 animate-in fade-in duration-200">
                    <label className="text-[10px] font-bold uppercase text-muted-foreground">
                      Adicionar via URL Externa ou Base64
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={manualImageInput}
                        onChange={(e) => setManualImageInput(e.target.value)}
                        placeholder="Cole aqui o link ou Base64..."
                        className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/30"
                      />
                      <button
                        type="button"
                        disabled={!manualImageInput.trim() || productImages.length >= MAX_PRODUCT_IMAGES}
                        onClick={handleAddManualImage}
                        className="px-3 py-2 rounded-xl bg-secondary text-primary text-xs font-bold hover:bg-secondary/80 disabled:opacity-50"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-border hover:bg-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isProcessingProductImage}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow disabled:opacity-50"
                >
                  Salvar Produto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Categoria */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden my-6">
            <div className="flex items-center justify-between p-4 border-b border-border bg-muted/20">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                {editingCategory ? 'Editar Categoria' : 'Nova Categoria'}
              </h3>
              <button
                onClick={() => setCategoryModalOpen(false)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-muted-foreground">Nome da Categoria</label>
                <input
                  type="text"
                  required
                  value={categoryForm.nome}
                  onChange={(e) => {
                    const nextNome = e.target.value;
                    setCategoryForm((prev) => ({
                      ...prev,
                      nome: nextNome,
                      slug: !editingCategory ? slugifyCategory(nextNome) : prev.slug,
                    }));
                  }}
                  placeholder="Ex: KIT lavabo"
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-muted-foreground">Slug</label>
                <input
                  type="text"
                  value={categoryForm.slug}
                  onChange={(e) => setCategoryForm({ ...categoryForm, slug: slugifyCategory(e.target.value) })}
                  placeholder="Ex: kit_lavabo"
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-muted-foreground">Descrição / Medidas</label>
                <textarea
                  rows={2}
                  value={categoryForm.descricao}
                  onChange={(e) => setCategoryForm({ ...categoryForm, descricao: e.target.value })}
                  placeholder="Ex: Toalha de lavabo 45 x 27 cm; Necessaire 11 x 16 cm."
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              {/* Imagem da Categoria com Upload e Preview */}
              <div className="space-y-2 pt-1 border-t border-border/50">
                <label className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-primary" />
                  Imagem da Categoria (Opcional)
                </label>

                <input
                  ref={categoryFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCategoryImageSelect}
                  className="hidden"
                />

                <div className="p-3 rounded-xl border border-border bg-muted/20 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-lg border border-border bg-background overflow-hidden flex items-center justify-center flex-shrink-0">
                    {categoryForm.imagem ? (
                      <img
                        src={resolveImageUrl(categoryForm.imagem)}
                        alt="Categoria"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Layers className="w-6 h-6 text-muted-foreground/40" />
                    )}
                  </div>

                  <div className="flex-1 space-y-1">
                    {categoryForm.imagem ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => categoryFileInputRef.current?.click()}
                          className="px-2 py-1 text-[11px] font-bold border border-border rounded-lg hover:bg-muted"
                        >
                          Trocar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCategoryForm({ ...categoryForm, imagem: '' });
                            setCategoryImageStats(null);
                          }}
                          className="px-2 py-1 text-[11px] font-bold text-rose-500 rounded-lg hover:bg-rose-500/10"
                        >
                          Remover
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => categoryFileInputRef.current?.click()}
                        className="px-3 py-1.5 text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Buscar Foto...</span>
                      </button>
                    )}
                    {categoryImageStats && (
                      <p className="text-[10px] text-muted-foreground">
                        {categoryImageStats.width}x{categoryImageStats.height}px ({formatBytes(categoryImageStats.newSize)})
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-border hover:bg-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isProcessingCategoryImage}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  Salvar Categoria
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
