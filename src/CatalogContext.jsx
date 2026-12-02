import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { COLLECTIONS } from "./data/products";
import { carregarCatalogo, carregarSite, shopifyConfigurado } from "./lib/shopify";

// CATÁLOGO + CONTEÚDO — tudo vem da Shopify.
//
// Produtos, preços, fotos e estoque saem da Storefront API; banners,
// textos e depoimentos saem dos metaobjects "gnation_site" e
// "gnation_depoimento". Editou no admin da Shopify ou no nosso /admin,
// a próxima visita já mostra.
//
// Campo de conteúdo vazio = o componente usa o original do layout (as
// imagens em public/assets). Assim o site nunca fica com buraco.
const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const [produtos, setProdutos] = useState([]);
  const [carregado, setCarregado] = useState(false);
  const [site, setSite] = useState({});
  const [depoimentos, setDepoimentos] = useState(null);

  useEffect(() => {
    if (!shopifyConfigurado()) {
      setCarregado(true);
      setDepoimentos([]);
      return;
    }
    let vivo = true;
    carregarCatalogo()
      .then((ps) => vivo && setProdutos(ps))
      .catch((e) => console.error("[catálogo]", e))
      .finally(() => vivo && setCarregado(true));
    carregarSite()
      .then((r) => {
        if (!vivo) return;
        setSite(r.site);
        setDepoimentos(r.depoimentos);
      })
      .catch((e) => {
        console.error("[conteúdo do site]", e);
        if (vivo) setDepoimentos([]);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const valor = useMemo(
    () => ({
      produtos,
      carregado,
      // compat: componentes antigos perguntavam `doBanco`
      doBanco: carregado,
      site,
      depoimentos,
      buscarPorSlug: (slug) => produtos.find((p) => p.slug === slug),
      buscarColecao: (slug) => {
        const c = COLLECTIONS[slug];
        if (!c) return null;
        return {
          ...c,
          slug,
          // categoria = "Tipo de produto" na Shopify; a tag com o slug da
          // coleção também coloca a peça lá (ex.: tag "g-customizadas")
          products: c.category
            ? produtos.filter((p) => p.category === c.category || p.tags.includes(slug))
            : produtos,
        };
      },
      // tags "destaque" / "confira" no produto (Shopify ou painel)
      destaques: produtos.filter((p) => p.destaque),
      confiras: produtos.filter((p) => p.confira),
    }),
    [produtos, carregado, site, depoimentos]
  );

  return <CatalogContext.Provider value={valor}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog precisa estar dentro de <CatalogProvider>");
  return ctx;
}

// Atalho pros componentes de conteúdo: valor do site ou o padrão do layout.
export function useSite(chave, padrao) {
  const { site } = useCatalog();
  const v = site[chave];
  if (v == null || v === "" || (Array.isArray(v) && v.length === 0)) return padrao;
  return v;
}
