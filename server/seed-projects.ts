import { getDb } from "./db";
import { projects } from "../drizzle/schema";

/**
 * Seed NÃO-DESTRUTIVO das empresas do Grupo Arqueo como projetos.
 *
 * Diferente de `seed.ts` (que apaga tudo e é só para ambiente de dev/demo),
 * este script NUNCA remove dados. Ele apenas garante que cada empresa da lista
 * abaixo exista como projeto ativo, usando o `code` (único) como chave.
 * Pode ser executado quantas vezes for necessário em produção, com segurança.
 *
 * Para adicionar/ajustar empresas: edite a lista COMPANIES abaixo e rode de novo.
 *   pnpm db:seed-projects
 */
const COMPANIES: { name: string; code: string; description?: string }[] = [
  { name: "Arqueoproject", code: "ARQUEOPROJECT" },
  { name: "Arqueogis Geoprocessamento", code: "ARQUEOGIS-GEO" },
  { name: "Arqueogis Preventiva", code: "ARQUEOGIS-PREV" },
  { name: "ArqueoOcean", code: "ARQUEOOCEAN" },
  // Adicione aqui novas empresas do Grupo Arqueo, ex.:
  // { name: "ArqueoXxxx", code: "ARQUEOXXXX" },
];

async function seedProjects() {
  console.log("🌱 Seed de empresas do Grupo Arqueo (não-destrutivo)...");
  const db = await getDb();
  if (!db) {
    console.error("Banco indisponível (defina DATABASE_URL).");
    process.exit(1);
  }

  for (const company of COMPANIES) {
    // Idempotente: cria se não existir; se existir (mesmo code), apenas
    // garante o nome atualizado e reativa. Nunca apaga nada.
    await db
      .insert(projects)
      .values({
        name: company.name,
        code: company.code,
        description: company.description,
        active: true,
      })
      .onDuplicateKeyUpdate({
        set: { name: company.name, active: true },
      });
    console.log(`  ✓ garantido: ${company.name} (${company.code})`);
  }

  console.log(`✨ Concluído. ${COMPANIES.length} empresa(s) garantida(s).`);
}

seedProjects()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("Seed de empresas falhou:", error);
    process.exit(1);
  });
