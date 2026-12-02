import { z } from "zod";
import { eq, desc, and } from "drizzle-orm";
import { router, gestorProcedure, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { vehicleSinistros, vehicles, users } from "../../drizzle/schema";
import { createAuditLog, getRequestInfo } from "../audit";
import { SINISTRO_STATUSES, SEVERITY_LEVELS } from "@shared/const";

// Sinistros = acidentes/eventos com o veículo (danos próprios e/ou terceiros,
// acionamento de seguro). Espelha o módulo de Multas: CRUD + listagem por
// veículo + exclusão lógica preservando auditoria.

export const sinistrosRouter = router({
  listByVehicle: protectedProcedure
    .input(z.object({ vehicleId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      return db
        .select({
          id: vehicleSinistros.id,
          vehicleId: vehicleSinistros.vehicleId,
          sinistroDate: vehicleSinistros.sinistroDate,
          description: vehicleSinistros.description,
          location: vehicleSinistros.location,
          severity: vehicleSinistros.severity,
          status: vehicleSinistros.status,
          thirdPartyInvolved: vehicleSinistros.thirdPartyInvolved,
          insurerName: vehicleSinistros.insurerName,
          claimNumber: vehicleSinistros.claimNumber,
          estimatedCost: vehicleSinistros.estimatedCost,
          responsibleDriverId: vehicleSinistros.responsibleDriverId,
          driverName: users.name,
          createdAt: vehicleSinistros.createdAt,
        })
        .from(vehicleSinistros)
        .leftJoin(users, eq(vehicleSinistros.responsibleDriverId, users.id))
        .where(
          and(
            eq(vehicleSinistros.vehicleId, input.vehicleId),
            eq(vehicleSinistros.isDeleted, false)
          )
        )
        .orderBy(desc(vehicleSinistros.sinistroDate));
    }),

  listAll: gestorProcedure
    .input(
      z
        .object({
          status: z.enum(SINISTRO_STATUSES).optional(),
        })
        .optional()
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const conditions = [eq(vehicleSinistros.isDeleted, false)];
      if (input?.status) conditions.push(eq(vehicleSinistros.status, input.status));

      return db
        .select({
          id: vehicleSinistros.id,
          vehicleId: vehicleSinistros.vehicleId,
          vehiclePlate: vehicles.plate,
          vehicleModel: vehicles.model,
          sinistroDate: vehicleSinistros.sinistroDate,
          description: vehicleSinistros.description,
          severity: vehicleSinistros.severity,
          status: vehicleSinistros.status,
          thirdPartyInvolved: vehicleSinistros.thirdPartyInvolved,
          insurerName: vehicleSinistros.insurerName,
          estimatedCost: vehicleSinistros.estimatedCost,
          driverName: users.name,
          createdAt: vehicleSinistros.createdAt,
        })
        .from(vehicleSinistros)
        .innerJoin(vehicles, eq(vehicleSinistros.vehicleId, vehicles.id))
        .leftJoin(users, eq(vehicleSinistros.responsibleDriverId, users.id))
        .where(and(...conditions))
        .orderBy(desc(vehicleSinistros.sinistroDate));
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const [result] = await db
        .select()
        .from(vehicleSinistros)
        .where(eq(vehicleSinistros.id, input.id))
        .limit(1);

      return result ?? null;
    }),

  create: gestorProcedure
    .input(
      z.object({
        vehicleId: z.number(),
        sinistroDate: z.date(),
        description: z.string().min(1, "Descrição é obrigatória"),
        location: z.string().max(500).optional(),
        severity: z.enum(SEVERITY_LEVELS).default("media"),
        thirdPartyInvolved: z.boolean().default(false),
        thirdPartyDetails: z.string().optional(),
        insurerName: z.string().max(255).optional(),
        claimNumber: z.string().max(100).optional(),
        policeReport: z.string().max(100).optional(),
        responsibleDriverId: z.number().optional(),
        estimatedCost: z.number().min(0).optional(),
        deductibleAmount: z.number().min(0).optional(),
        observations: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const result = await db.insert(vehicleSinistros).values({
        vehicleId: input.vehicleId,
        sinistroDate: input.sinistroDate,
        description: input.description,
        location: input.location,
        severity: input.severity,
        status: "aberto",
        thirdPartyInvolved: input.thirdPartyInvolved,
        thirdPartyDetails: input.thirdPartyDetails,
        insurerName: input.insurerName,
        claimNumber: input.claimNumber,
        policeReport: input.policeReport,
        responsibleDriverId: input.responsibleDriverId,
        estimatedCost:
          input.estimatedCost !== undefined ? String(input.estimatedCost) : undefined,
        deductibleAmount:
          input.deductibleAmount !== undefined
            ? String(input.deductibleAmount)
            : undefined,
        observations: input.observations,
        registeredById: ctx.user.id,
      });
      const insertId = result[0].insertId;

      await createAuditLog({
        user: ctx.user,
        action: "CREATE",
        entityType: "vehicle_sinistro",
        entityId: insertId,
        newData: input as Record<string, unknown>,
        ...getRequestInfo(ctx.req),
      });

      return { id: insertId };
    }),

  update: gestorProcedure
    .input(
      z.object({
        id: z.number(),
        vehicleId: z.number().optional(),
        sinistroDate: z.date().optional(),
        description: z.string().min(1).optional(),
        location: z.string().max(500).nullable().optional(),
        severity: z.enum(SEVERITY_LEVELS).optional(),
        status: z.enum(SINISTRO_STATUSES).optional(),
        thirdPartyInvolved: z.boolean().optional(),
        thirdPartyDetails: z.string().nullable().optional(),
        insurerName: z.string().max(255).nullable().optional(),
        claimNumber: z.string().max(100).nullable().optional(),
        policeReport: z.string().max(100).nullable().optional(),
        responsibleDriverId: z.number().nullable().optional(),
        estimatedCost: z.number().min(0).nullable().optional(),
        deductibleAmount: z.number().min(0).nullable().optional(),
        observations: z.string().nullable().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const { id, ...updateFields } = input;

      const [previous] = await db
        .select()
        .from(vehicleSinistros)
        .where(eq(vehicleSinistros.id, id))
        .limit(1);

      if (!previous) throw new Error("Sinistro não encontrado");

      const setData: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(updateFields)) {
        if (value === undefined) continue;
        if (key === "estimatedCost" || key === "deductibleAmount") {
          setData[key] = value !== null ? String(value) : null;
        } else {
          setData[key] = value;
        }
      }

      if (Object.keys(setData).length === 0) return { success: true };

      await db
        .update(vehicleSinistros)
        .set(setData)
        .where(eq(vehicleSinistros.id, id));

      await createAuditLog({
        user: ctx.user,
        action: "UPDATE",
        entityType: "vehicle_sinistro",
        entityId: id,
        previousData: previous as Record<string, unknown>,
        newData: setData as Record<string, unknown>,
        ...getRequestInfo(ctx.req),
      });

      return { success: true };
    }),

  delete: gestorProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const [previous] = await db
        .select()
        .from(vehicleSinistros)
        .where(eq(vehicleSinistros.id, input.id))
        .limit(1);

      if (!previous) throw new Error("Sinistro não encontrado");
      if (previous.isDeleted) throw new Error("Sinistro já foi excluído");

      await db
        .update(vehicleSinistros)
        .set({
          isDeleted: true,
          deletedById: ctx.user.id,
          deletedAt: new Date(),
        })
        .where(eq(vehicleSinistros.id, input.id));

      await createAuditLog({
        user: ctx.user,
        action: "DELETE",
        entityType: "vehicle_sinistro",
        entityId: input.id,
        previousData: previous as Record<string, unknown>,
        newData: { isDeleted: true } as Record<string, unknown>,
        ...getRequestInfo(ctx.req),
      });

      return { success: true };
    }),

  stats: gestorProcedure.query(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const all = await db
      .select({
        status: vehicleSinistros.status,
        estimatedCost: vehicleSinistros.estimatedCost,
      })
      .from(vehicleSinistros)
      .where(eq(vehicleSinistros.isDeleted, false));

    const abertos = all.filter(
      s => s.status !== "encerrado" && s.status !== "negado"
    ).length;
    const totalEstimado = all.reduce(
      (sum, s) => sum + Number(s.estimatedCost || 0),
      0
    );

    return { total: all.length, abertos, totalEstimado };
  }),
});
