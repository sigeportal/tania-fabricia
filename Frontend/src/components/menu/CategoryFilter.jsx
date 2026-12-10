import React, { useState, useEffect } from "react";
import { CategoryService } from "@/components/api/services";

function getCategoryIcon(name = "") {
  const n = name.toLowerCase();
  if (n.includes("toalha") || n.includes("lavabo") || n.includes("banho")) return "🧺";
  if (n.includes("necessaire") || n.includes("bolsa") || n.includes("frasqueira") || n.includes("maleta")) return "👜";
  if (n.includes("bordad") || n.includes("costura") || n.includes("porta")) return "🧵";
  if (n.includes("kit") || n.includes("presente") || n.includes("caixa") || n.includes("cesta")) return "🎁";
  if (n.includes("bebe") || n.includes("bebê") || n.includes("infantil") || n.includes("maternidade")) return "🧸";
  return "✨";
}

export default function CategoryFilter({ selectedCategory, onCategoryChange }) {
  const [categories, setCategories] = useState([]);

  const loadCategories = async () => {
    try {
      const data = await CategoryService.list();
      setCategories(Array.isArray(data) ? data : []);
    } catch (e) {
      setCategories([]);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  return (
    <div className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-2 whitespace-nowrap hide-scrollbar">
      {/* Pílula Todos */}
      <button
        type="button"
        onClick={() => onCategoryChange("todos")}
        className={`px-4 sm:px-5 py-2.5 rounded-2xl text-xs flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
          selectedCategory === "todos"
            ? "bg-primary text-primary-foreground font-bold shadow-md"
            : "bg-card text-foreground border border-border hover:border-primary font-semibold shadow-sm"
        }`}
      >
        <span className="text-sm">✨</span>
        <span>Todos os Produtos</span>
      </button>

      {categories.map((category) => {
        const isActive = selectedCategory === category.codigo;
        return (
          <button
            type="button"
            key={category.codigo}
            onClick={() => onCategoryChange(category.codigo)}
            className={`px-4 sm:px-5 py-2.5 rounded-2xl text-xs flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
              isActive
                ? "bg-primary text-primary-foreground font-bold shadow-md"
                : "bg-card text-foreground border border-border hover:border-primary font-semibold shadow-sm"
            }`}
          >
            <span className="text-sm">{getCategoryIcon(category.nome)}</span>
            <span>{category.nome}</span>
          </button>
        );
      })}
    </div>
  );
}
