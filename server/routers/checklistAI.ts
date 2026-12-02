import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { router, gestorProcedure } from "../_core/trpc";
import { getDb } from "../db";
import {
  checklists,
  checklistResponses,
  checklistTemplateItems,
  vehicles,
} from "../../drizzle/schema";
import { invokeLLM } from "../_core/llm";
import { MAINTENANCE_TYPES, SEVERITY_LEVELS } from "@shared/const";
import { TRPCError } from "@trpc/server";

// IA de checklist → OS: analisa as não conformidades (itens "NÃO OK") de um
// checklist e propõe uma Ordem de Serviço (descrição consolidada, tipo,
// prioridade e itens de peças/serviços). A sugestão é SÓ proposta — o gestor
// revisa e confirma a criação da OS (humano no circuito, como o restante da IA).

function extractText(result: Awaited<ReturnType<typeof invokeLLM>>): string {
  const content = result.choices[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter(
        (c): c is { type: "text"; text: string } =>
          typeof c === "object" && "type" in c && c.type === "text"
      )
      .map(c => c.text)
      .join("");
  }
  return "";
}

export const checklistAIRouter = router({
  suggestServiceOrder: gestorProcedure
    .input(z.object({ checklistId: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const [checklist] = await db
        .select({
          id: checklists.id,
          vehicleId: checklists.vehicleId,
          plate: vehicles.plate,
          model: vehicles.model,
          observations: checklists.observations,
        })
        .from(checklists)
        .innerJoin(vehicles, eq(checklists.vehicleId, vehicles.id))
        .where(
          and(eq(checklists.id, input.checklistId), eq(checklists.isDeleted, false))
        )
        .limit(1);

      if (!checklist) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Checklist não encontrado" });
      }

      const responses = await db
        .select({
          itemDescription: checklistTemplateItems.description,
          itemCategory: checklistTemplateItems.category,
          isCritical: checklistTemplateItems.isCritical,
          response: checklistResponses.response,
          comment: checklistResponses.comment,
        })
        .from(checklistResponses)
        .innerJoin(
          checklistTemplateItems,
          eq(checklistResponses.templateItemId, checklistTemplateItems.id)
        )
        .where(eq(checklistResponses.checklistId, input.checklistId));

      const naoConformidades = responses.filter(r => r.response === "nao_ok");

      if (naoConformidades.length === 0) {
        return {
          success: false as const,
          vehicleId: checklist.vehicleId,
          error:
            "Este checklist não tem itens em não conformidade (NÃO OK). Não há o que gerar.",
          suggestion: null,
        };
      }

      const problemas = naoConformidades
        .map(
          (r, i) =>
            `${i + 1}. [${r.itemCategory ?? "Geral"}${
              r.isCritical ? ", CRÍTICO" : ""
            }] ${r.itemDescription}${r.comment ? ` — Observação do motorista: ${r.comment}` : ""}`
        )
        .join("\n");

      const result = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `Você é um mecânico-chefe de uma frota de veículos no Brasil. A partir das não conformidades de um checklist, proponha UMA Ordem de Serviço (OS) de manutenção.
Responda APENAS com um JSON válido, sem markdown e sem explicações, com os campos:
- maintenanceType: "corretiva" ou "preventiva" (quase sempre "corretiva" quando há defeito).
- priority: "baixa", "media" ou "alta" (use "alta" se houver item crítico ou risco de segurança).
- description: string em português, consolidando os problemas e o que precisa ser feito, de forma objetiva para a oficina.
- items: lista de objetos { "description": string, "quantity": number } com as peças/serviços prováveis. Use quantidades inteiras realistas. Não invente preços.
Não inclua nenhum outro campo.`,
          },
          {
            role: "user",
            content: `Veículo: ${checklist.plate} - ${checklist.model}.
Não conformidades encontradas no checklist:
${problemas}
${checklist.observations ? `\nObservações gerais do checklist: ${checklist.observations}` : ""}`,
          },
        ],
        responseFormat: { type: "json_object" },
        maxTokens: 1200,
      });

      const text = extractText(result).trim();
      let clean = text;
      if (clean.startsWith("```")) {
        clean = clean.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      }

      try {
        const parsed = JSON.parse(clean) as {
          maintenanceType?: string;
          priority?: string;
          description?: string;
          items?: Array<{ description?: string; quantity?: number }>;
        };

        const maintenanceType = (
          MAINTENANCE_TYPES as readonly string[]
        ).includes(parsed.maintenanceType ?? "")
          ? (parsed.maintenanceType as (typeof MAINTENANCE_TYPES)[number])
          : "corretiva";
        const priority = (SEVERITY_LEVELS as readonly string[]).includes(
          parsed.priority ?? ""
        )
          ? (parsed.priority as (typeof SEVERITY_LEVELS)[number])
          : "media";

        const items = Array.isArray(parsed.items)
          ? parsed.items
              .filter(it => it && typeof it.description === "string" && it.description.trim())
              .slice(0, 50)
              .map(it => ({
                description: String(it.description).trim(),
                quantity:
                  Number.isFinite(it.quantity) && Number(it.quantity) > 0
                    ? Math.round(Number(it.quantity))
                    : 1,
              }))
          : [];

        return {
          success: true as const,
          vehicleId: checklist.vehicleId,
          error: null,
          suggestion: {
            maintenanceType,
            priority,
            description:
              typeof parsed.description === "string" && parsed.description.trim()
                ? parsed.description.trim()
                : problemas,
            items,
          },
        };
      } catch {
        return {
          success: false as const,
          vehicleId: checklist.vehicleId,
          error:
            "A IA não retornou uma sugestão válida. Tente novamente ou crie a OS manualmente.",
          suggestion: null,
        };
      }
    }),
});
