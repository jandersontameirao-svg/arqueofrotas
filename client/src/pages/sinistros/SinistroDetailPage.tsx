import { useUser, isGestor } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  CarFront,
  ArrowLeft,
  Pencil,
  Trash2,
  Loader2,
  Car,
  Calendar,
  DollarSign,
  MapPin,
  User,
  FileText,
  Hash,
  Shield,
  Users,
} from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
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

export function SinistroDetailPage() {
  const { user } = useUser();
  const canEdit = isGestor(user);
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const sinistroId = Number(params.id);

  const { data: sinistro, isLoading } = trpc.sinistros.getById.useQuery({
    id: sinistroId,
  });
  const { data: vehiclesList } = trpc.vehicles.list.useQuery();
  const { data: usersList } = trpc.users.listActive.useQuery();

  const utils = trpc.useUtils();

  const deleteMutation = trpc.sinistros.delete.useMutation({
    onSuccess: () => {
      toast.success("Sinistro excluído com sucesso");
      utils.sinistros.invalidate();
      navigate("/sinistros");
    },
    onError: (error) => toast.error(error.message || "Erro ao excluir"),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!sinistro) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/sinistros">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <PageHeader
            title="Sinistro não encontrado"
            description="O sinistro solicitado não existe"
            icon={CarFront}
          />
        </div>
      </div>
    );
  }

  const vehicle = vehiclesList?.find((v) => v.id === sinistro.vehicleId);
  const driver = usersList?.find((u) => u.id === sinistro.responsibleDriverId);
  const registeredBy = usersList?.find((u) => u.id === sinistro.registeredById);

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

  const formatDate = (date: string | Date | null) =>
    date ? format(new Date(date), "dd/MM/yyyy", { locale: ptBR }) : "-";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/sinistros">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <PageHeader
            title={`Sinistro #${sinistro.id}`}
            description={formatDate(sinistro.sinistroDate)}
            icon={CarFront}
          />
          {statusBadge(sinistro.status)}
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <Link to={`/sinistros/${sinistro.id}/edit`}>
                <Pencil className="h-4 w-4 mr-2" />
                Editar
              </Link>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4 mr-2" />
                  )}
                  Excluir
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                  <AlertDialogDescription>
                    Tem certeza que deseja excluir este sinistro? A ação é
                    registrada na auditoria.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteMutation.mutate({ id: sinistro.id })}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Confirmar Exclusão
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Ocorrido
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3">
              <div className="flex items-start gap-3">
                <FileText className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm text-muted-foreground">Descrição</p>
                  <p className="font-medium whitespace-pre-wrap">
                    {sinistro.description}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm text-muted-foreground">Data</p>
                  <p>{formatDate(sinistro.sinistroDate)}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Hash className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm text-muted-foreground">Gravidade</p>
                  <p>
                    {LABELS.severityLevels[
                      sinistro.severity as keyof typeof LABELS.severityLevels
                    ] ?? sinistro.severity}
                  </p>
                </div>
              </div>
              {sinistro.location && (
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">Local</p>
                    <p>{sinistro.location}</p>
                  </div>
                </div>
              )}
              {sinistro.policeReport && (
                <div className="flex items-start gap-3">
                  <Hash className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">Nº do B.O.</p>
                    <p className="font-mono">{sinistro.policeReport}</p>
                  </div>
                </div>
              )}
              {sinistro.thirdPartyInvolved && (
                <div className="flex items-start gap-3">
                  <Users className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Terceiros Envolvidos
                    </p>
                    <p className="whitespace-pre-wrap">
                      {sinistro.thirdPartyDetails || "Sim"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Seguro e Vínculos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3">
              {sinistro.insurerName && (
                <div className="flex items-start gap-3">
                  <Shield className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">Seguradora</p>
                    <p>{sinistro.insurerName}</p>
                  </div>
                </div>
              )}
              {sinistro.claimNumber && (
                <div className="flex items-start gap-3">
                  <Hash className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Aviso de Sinistro
                    </p>
                    <p className="font-mono">{sinistro.claimNumber}</p>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3">
                <DollarSign className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm text-muted-foreground">
                    Prejuízo Estimado
                  </p>
                  <p className="font-medium text-lg">
                    {formatCurrency(sinistro.estimatedCost)}
                  </p>
                </div>
              </div>
              {sinistro.deductibleAmount && (
                <div className="flex items-start gap-3">
                  <DollarSign className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">Franquia</p>
                    <p>{formatCurrency(sinistro.deductibleAmount)}</p>
                  </div>
                </div>
              )}
              <div className="border-t pt-3 mt-2">
                <div className="flex items-start gap-3">
                  <Car className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">Veículo</p>
                    <p>
                      {vehicle
                        ? `${vehicle.plate} - ${vehicle.model}`
                        : `ID ${sinistro.vehicleId}`}
                    </p>
                  </div>
                </div>
              </div>
              {driver && (
                <div className="flex items-start gap-3">
                  <User className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Condutor no Momento
                    </p>
                    <p>{driver.name}</p>
                  </div>
                </div>
              )}
              {registeredBy && (
                <div className="flex items-start gap-3">
                  <User className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Registrado por
                    </p>
                    <p>{registeredBy.name}</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {sinistro.observations && (
        <Card>
          <CardHeader>
            <CardTitle>Observações</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">
              {sinistro.observations}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <span>Criado em: {formatDate(sinistro.createdAt)}</span>
            <span>Atualizado em: {formatDate(sinistro.updatedAt)}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
