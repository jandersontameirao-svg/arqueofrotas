import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { router, gestorProcedure } from "../_core/trpc";
import { getDb } from "../db";
import {
  vehicles,
  vehicleFines,
  serviceOrders,
  serviceOrderItems,
} from "../../drizzle/schema";

// Custo total de um veículo = multas (amount, não excluídas) + manutenção
// (soma dos itens de OS não excluídas). Tudo agregado no banco e consolidado
// por veículo para o relatório de custos e para o card no detalhe do veículo.

type CostRow = {
  vehicleId: number;
  plate: string;
  fleetNumber: string | null;
  model: string;
  status: string;
  finesTotal: number;
  maintenanceTotal: number;
  total: number;
};

async function finesByVehicle(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  vehicleId?: number
) {
  const where = vehicleId
    ? and(eq(vehicleFines.isDeleted, false), eq(vehicleFines.vehicleId, vehicleId))
    : eq(vehicleFines.isDeleted, false);
  return db
    .select({
      vehicleId: vehicleFines.vehicleId,
      total: sql<string>`COALESCE(SUM(${vehicleFines.amount}), 0)`,
    })
    .from(vehicleFines)
    .where(where)
    .groupBy(vehicleFines.vehicleId);
}

async function maintenanceByVehicle(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  vehicleId?: number
) {
  const where = vehicleId
    ? and(eq(serviceOrders.isDeleted, false), eq(serviceOrders.vehicleId, vehicleId))
    : eq(serviceOrders.isDeleted, false);
  return db
    .select({
      vehicleId: serviceOrders.vehicleId,
      total: sql<string>`COALESCE(SUM(${serviceOrderItems.totalPrice}), 0)`,
    })
    .from(serviceOrders)
    .leftJoin(
      serviceOrderItems,
      eq(serviceOrderItems.serviceOrderId, serviceOrders.id)
    )
    .where(where)
    .groupBy(serviceOrders.vehicleId);
}

export const costsRouter = router({
  // Resumo de custos por veículo (relatório de custos)
  byVehicle: gestorProcedure.query(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const [fleet, fines, maintenance] = await Promise.all([
      db
        .select({
          vehicleId: vehicles.id,
          plate: vehicles.plate,
          fleetNumber: vehicles.fleetNumber,
          model: vehicles.model,
          status: vehicles.status,
        })
        .from(vehicles)
        .where(eq(vehicles.active, true))
        .orderBy(vehicles.plate),
      finesByVehicle(db),
      maintenanceByVehicle(db),
    ]);

    const finesMap = new Map(fines.map(f => [f.vehicleId, Number(f.total)]));
    const maintMap = new Map(
      maintenance.map(m => [m.vehicleId, Number(m.total)])
    );

    const rows: CostRow[] = fleet.map(v => {
      const finesTotal = finesMap.get(v.vehicleId) ?? 0;
      const maintenanceTotal = maintMap.get(v.vehicleId) ?? 0;
      return {
        vehicleId: v.vehicleId,
        plate: v.plate,
        fleetNumber: v.fleetNumber,
        model: v.model,
        status: v.status,
        finesTotal,
        maintenanceTotal,
        total: finesTotal + maintenanceTotal,
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        finesTotal: acc.finesTotal + r.finesTotal,
        maintenanceTotal: acc.maintenanceTotal + r.maintenanceTotal,
        total: acc.total + r.total,
      }),
      { finesTotal: 0, maintenanceTotal: 0, total: 0 }
    );

    return { rows, totals };
  }),

  // Custos de um único veículo (card no detalhe)
  forVehicle: gestorProcedure
    .input(z.object({ vehicleId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const [fines, maintenance] = await Promise.all([
        finesByVehicle(db, input.vehicleId),
        maintenanceByVehicle(db, input.vehicleId),
      ]);

      const finesTotal = Number(fines[0]?.total ?? 0);
      const maintenanceTotal = Number(maintenance[0]?.total ?? 0);

      return {
        finesTotal,
        maintenanceTotal,
        total: finesTotal + maintenanceTotal,
      };
    }),
});
