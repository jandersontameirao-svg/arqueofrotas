import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useUser, isGestor } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { exportToCSV, exportToPDF } from "@/lib/export";
import { toast } from "sonner";
import { LABELS } from "@shared/const";

function brl(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function CostsReportPage() {
  const [, navigate] = useLocation();
  const { user } = useUser();
  const canView = isGestor(user);

  const { data, isLoading } = trpc.costs.byVehicle.useQuery(undefined, {
    enabled: canView,
  });

  if (!canView) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Acesso negado</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/")}>
          Voltar ao Dashboard
        </Button>
      </div>
    );
  }

  const rows = data?.rows ?? [];
  const totals = data?.totals ?? {
    finesTotal: 0,
    maintenanceTotal: 0,
    total: 0,
  };

  const statusLabel = (status: string) =>
    LABELS.vehicleStatuses[status as keyof typeof LABELS.vehicleStatuses] ??
    status;

  const buildExportRows = () =>
    rows.map(r => ({
      viatura: r.fleetNumber ?? "-",
      placa: r.plate,
      modelo: r.model,
      situacao: statusLabel(r.status),
      multas: brl(r.finesTotal),
      manutencao: brl(r.maintenanceTotal),
      total: brl(r.total),
    }));

  const exportColumns = [
    { key: "viatura" as const, label: "Nº Viatura" },
    { key: "placa" as const, label: "Placa" },
    { key: "modelo" as const, label: "Modelo" },
    { key: "situacao" as const, label: "Situação" },
    { key: "multas" as const, label: "Multas" },
    { key: "manutencao" as const, label: "Manutenção" },
    { key: "total" as const, label: "Total" },
  ];

  const handleCSV = () => {
    if (rows.length === 0) {
      toast.error("Não há dados para exportar");
      return;
    }
    exportToCSV(buildExportRows(), "arqueofrotas-custos", exportColumns);
  };

  const handlePDF = async () => {
    if (rows.length === 0) {
      toast.error("Não há dados para exportar");
      return;
    }
    await exportToPDF(
      buildExportRows(),
      "arqueofrotas-custos",
      "Relatório de Custos por Veículo",
      exportColumns,
      {
        orientation: "landscape",
        subtitle: `Total da frota: ${brl(totals.total)}`,
      }
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatório de Custos"
        description="Custos acumulados por veículo (multas + manutenção)"
        icon={DollarSign}
      />

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={handleCSV}>
          <FileSpreadsheet className="h-4 w-4 mr-2" />
          Exportar CSV
        </Button>
        <Button variant="outline" onClick={handlePDF}>
          <FileText className="h-4 w-4 mr-2" />
          Exportar PDF
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Multas</p>
            <p className="text-2xl font-bold">{brl(totals.finesTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Manutenção</p>
            <p className="text-2xl font-bold">{brl(totals.maintenanceTotal)}</p>
          </CardContent>
        </Card>
        <Card className="border-primary/40">
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total da Frota</p>
            <p className="text-2xl font-bold text-primary">{brl(totals.total)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Custos por Veículo</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              Nenhum veículo com custos registrados.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Veículo</th>
                    <th className="py-2 pr-4 font-medium text-right">Multas</th>
                    <th className="py-2 pr-4 font-medium text-right">
                      Manutenção
                    </th>
                    <th className="py-2 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr
                      key={r.vehicleId}
                      className="border-b last:border-0 hover:bg-muted/40 cursor-pointer"
                      onClick={() => navigate(`/vehicles/${r.vehicleId}`)}
                    >
                      <td className="py-2 pr-4">
                        <span className="font-mono font-medium">{r.plate}</span>
                        <span className="text-muted-foreground">
                          {r.fleetNumber ? ` · Viatura ${r.fleetNumber}` : ""} ·{" "}
                          {r.model}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {brl(r.finesTotal)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {brl(r.maintenanceTotal)}
                      </td>
                      <td className="py-2 text-right font-semibold">
                        {brl(r.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
