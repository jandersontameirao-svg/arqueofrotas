import { useUser, isGestor } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CarFront,
  Plus,
  Search,
  Calendar,
  DollarSign,
  Eye,
  Pencil,
  Trash2,
  MoreVertical,
  Loader2,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { LABELS } from "@shared/const";

const STATUS_STYLE: Record<string, string> = {
  aberto: "bg-yellow-50 text-yellow-700 border-yellow-200",
  em_analise: "bg-blue-50 text-blue-700 border-blue-200",
  em_reparo: "bg-orange-50 text-orange-700 border-orange-200",
  encerrado: "bg-green-50 text-green-700 border-green-200",
  negado: "bg-gray-50 text-gray-700 border-gray-200",
};

export function SinistrosPage() {
  const { user } = useUser();
  const canEdit = isGestor(user);
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: sinistros, isLoading, isError, error } =
    trpc.sinistros.listAll.useQuery();

  const utils = trpc.useUtils();

  const deleteMutation = trpc.sinistros.delete.useMutation({
    onSuccess: () => {
      toast.success("Sinistro excluído com sucesso");
      utils.sinistros.invalidate();
      setDeleteId(null);
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao excluir sinistro");
      setDeleteId(null);
    },
  });

  const filtered = sinistros?.filter((s) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      s.vehiclePlate?.toLowerCase().includes(q) ||
      s.vehicleModel?.toLowerCase().includes(q) ||
      s.description?.toLowerCase().includes(q) ||
      s.insurerName?.toLowerCase().includes(q)
    );
  });

  const statusBadge = (status: string) => (
    <Badge variant="outline" className={STATUS_STYLE[status] ?? ""}>
      {LABELS.sinistroStatuses[status as keyof typeof LABELS.sinistroStatuses] ??
        status}
    </Badge>
  );

  const formatCurrency = (value: string | null) =>
    value
      ? new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency: "BRL",
        }).format(Number(value))
      : "-";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Sinistros"
          description="Acidentes e acionamentos de seguro da frota"
          icon={CarFront}
        />
        {canEdit && (
          <Button asChild>
            <Link to="/sinistros/new">
              <Plus className="h-4 w-4 mr-2" />
              Registrar Sinistro
            </Link>
          </Button>
        )}
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por placa, modelo, descrição, seguradora..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center min-h-[200px]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CarFront className="h-12 w-12 text-destructive mb-4" />
            <p className="text-lg font-medium">Erro ao carregar sinistros</p>
            <p className="text-sm text-muted-foreground">
              {error?.message || "Tente novamente mais tarde"}
            </p>
          </CardContent>
        </Card>
      ) : filtered && filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((s) => (
            <Card
              key={s.id}
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate(`/sinistros/${s.id}`)}
            >
              <CardContent className="flex items-center gap-4 py-4">
                <div className="h-10 w-10 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
                  <CarFront className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="flex-1 min-w-0 grid gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {s.vehiclePlate || "Sem placa"} - {s.vehicleModel || ""}
                    </span>
                    {statusBadge(s.status)}
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    {s.sinistroDate && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(s.sinistroDate), "dd/MM/yyyy", {
                          locale: ptBR,
                        })}
                      </span>
                    )}
                    {s.insurerName && <span>Seguradora: {s.insurerName}</span>}
                    {s.estimatedCost && (
                      <span className="flex items-center gap-1 font-medium text-foreground">
                        <DollarSign className="h-3 w-3" />
                        {formatCurrency(s.estimatedCost)}
                      </span>
                    )}
                  </div>
                  {s.description && (
                    <p className="text-sm text-muted-foreground truncate">
                      {s.description}
                    </p>
                  )}
                </div>
                <div
                  className="shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => navigate(`/sinistros/${s.id}`)}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Ver Detalhes
                      </DropdownMenuItem>
                      {canEdit && (
                        <>
                          <DropdownMenuItem
                            onClick={() => navigate(`/sinistros/${s.id}/edit`)}
                          >
                            <Pencil className="h-4 w-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setDeleteId(s.id)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CarFront className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium">Nenhum sinistro registrado</p>
            <p className="text-sm text-muted-foreground">
              {search
                ? "Tente ajustar sua busca"
                : "Registre o primeiro sinistro da frota"}
            </p>
          </CardContent>
        </Card>
      )}

      <AlertDialog
        open={deleteId !== null}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este sinistro? A ação é registrada
              na auditoria.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : null}
              Confirmar Exclusão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
