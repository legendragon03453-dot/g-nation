// Gera src/data/recortes.js com os nomes das fotos que já têm versão sem
// fundo em public/assets/recortes/. Rode depois de scripts/recortar-fundo.py.
import { readdirSync, writeFileSync } from "node:fs";

const nomes = readdirSync("public/assets/recortes")
  .filter((f) => f.endsWith(".webp"))
  .map((f) => f.replace(/\.webp$/, ""))
  .sort();

writeFileSync(
  "src/data/recortes.js",
  `// GERADO por scripts/listar-recortes.mjs — não edite à mão.\n` +
    `// Fotos da Shopify (nome do arquivo, sem extensão) que têm versão sem\n` +
    `// fundo branco em public/assets/recortes/<nome>.webp.\n` +
    `export const RECORTES = new Set(${JSON.stringify(nomes, null, 2)});\n`
);
console.log(`${nomes.length} recortes listados`);
