import { Link } from "react-router-dom";
import "./ImageGrid.css";
import { useSite } from "../CatalogContext";

// Banner duplo: as duas fotos vão pra coleção completa ao clicar (anotação
// do Figma no node 27:172, "PROVA SOCIAL").
export default function ImageGrid() {
  const foto1 = useSite("banner_1", "/assets/banner/homem-corrente.png");
  const foto2 = useSite("banner_2", "/assets/banner/maos-aneis.png");
  const link = useSite("banner_link", "/colecao/g-shop");
  return (
    <Link className="image-grid" to={link} aria-label="Ver coleção completa">
      <div className="image-grid__tile">
        <img src={foto1} alt="" />
      </div>
      <div className="image-grid__tile">
        <img src={foto2} alt="" />
      </div>
      <span className="image-grid__cta">
        Ver coleção <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
