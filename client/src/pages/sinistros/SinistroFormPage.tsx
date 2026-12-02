import { trpc } from "@/lib/trpc";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CarFront, Save, ArrowLeft, Loader2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { SINISTRO_STATUSES, SEVERITY_LEVELS, LABELS } from "@shared/const";

export function SinistroFormPage() {
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const isEditing = !!params.id;
  const sinistroId = params.id ? Number(params.id) : undefined;

  const initialVehicleId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("vehicleId") ?? ""
      : "";

  const [vehicleId, setVehicleId] = useState(initialVehicleId);
  const [sinistroDate, setSinistroDate] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [severity, setSeverity] = useState("media");
  const [status, setStatus] = useState("aberto");
  const [thirdPartyInvolved, setThirdPartyInvolved] = useState(false);
  const [thirdPartyDetails, setThirdPartyDetails] = useState("");
  const [insurerName, setInsurerName] = useState("");
  const [claimNumber, setClaimNumber] = useState("");
  const [policeReport, setPoliceReport] = useState("");
  const [responsibleDriverId, setResponsibleDriverId] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [deductibleAmount, setDeductibleAmount] = useState("");
  const [observations, setObservations] = useState("");

  const { data: vehiclesList } = trpc.vehicles.list.useQuery();
  const { data: usersList } = trpc.users.listActive.useQuery();
  const { data: existing, isLoading: loading } = trpc.sinistros.getById.useQuery(
    { id: sinistroId! },
    { enabled: isEditing && !!sinistroId }
  );

  useEffect(() => {
    if (existing && isEditing) {
      setVehicleId(String(existing.vehicleId));
      setSinistroDate(
        existing.sinistroDate
          ? new Date(existing.sinistroDate).toISOString().split("T")[0]
          : ""
      );
      setDescription(existing.description || "");
      setLocation(existing.location || "");
      setSeverity(existing.severity || "media");
      setStatus(existing.status || "aberto");
      setThirdPartyInvolved(!!existing.thirdPartyInvolved);
      setThirdPartyDetails(existing.thirdPartyDetails || "");
      setInsurerName(existing.insurerName || "");
      setClaimNumber(existing.claimNumber || "");
      setPoliceReport(existing.policeReport || "");
      setResponsibleDriverId(
        existing.responsibleDriverId ? String(existing.responsibleDriverId) : ""
      );
      setEstimatedCost(
        existing.estimatedCost ? String(Number(existing.estimatedCost)) : ""
      );
      setDeductibleAmount(
        existing.deductibleAmount
          ? String(Number(existing.deductibleAmount))
          : ""
      );
      setObservations(existing.observations || "");
    }
  }, [existing, isEditing]);

  const utils = trpc.useUtils();

  const createMutation = trpc.sinistros.create.useMutation({
    onSuccess: () => {
      toast.success("Sinistro registrado com sucesso");
      utils.sinistros.invalidate();
      navigate("/sinistros");
    },
    onError: (error) => toast.error(error.message || "Erro ao registrar"),
  });

  const updateMutation = trpc.sinistros.update.useMutation({
    onSuccess: () => {
      toast.success("Sinistro atualizado com sucesso");
      utils.sinistros.invalidate();
      navigate("/sinistros");
    },
    onError: (error) => toast.error(error.message || "Erro ao atualizar"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId || !sinistroDate || !description) {
      toast.error("Preencha os campos obrigatórios");
      return;
    }

    if (isEditing && sinistroId) {
      updateMutation.mutate({
        id: sinistroId,
        vehicleId: Number(vehicleId),
        sinistroDate: new Date(sinistroDate),
        description,
        location: location || null,
        severity: severity as (typeof SEVERITY_LEVELS)[number],
        status: status as (typeof SINISTRO_STATUSES)[number],
        thirdPartyInvolved,
        thirdPartyDetails: thirdPartyDetails || null,
        insurerName: insurerName || null,
        claimNumber: claimNumber || null,
        policeReport: policeReport || null,
        responsibleDriverId: responsibleDriverId
          ? Number(responsibleDriverId)
          : null,
        estimatedCost: estimatedCost ? Number(estimatedCost) : null,
        deductibleAmount: deductibleAmount ? Number(deductibleAmount) : null,
        observations: observations || null,
      });
    } else {
      createMutation.mutate({
        vehicleId: Number(vehicleId),
        sinistroDate: new Date(sinistroDate),
        description,
        location: location || undefined,
        severity: severity as (typeof SEVERITY_LEVELS)[number],
        thirdPartyInvolved,
        thirdPartyDetails: thirdPartyDetails || undefined,
        insurerName: insurerName || undefined,
        claimNumber: claimNumber || undefined,
        policeReport: policeReport || undefined,
        responsibleDriverId: responsibleDriverId
          ? Number(responsibleDriverId)
          : undefined,
        estimatedCost: estimatedCost ? Number(estimatedCost) : undefined,
        deductibleAmount: deductibleAmount ? Number(deductibleAmount) : undefined,
        observations: observations || undefined,
      });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (isEditing && loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/sinistros">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <PageHeader
          title={isEditing ? "Editar Sinistro" : "Registrar Sinistro"}
          description={
            isEditing
              ? "Edite os dados do sinistro"
              : "Registre um acidente / acionamento de seguro"
          }
          icon={CarFront}
        />
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Dados do Sinistro</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Veículo *</Label>
                <Select value={vehicleId} onValueChange={setVehicleId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o veículo" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehiclesList?.map((v) => (
                      <SelectItem key={v.id} value={String(v.id)}>
                        {v.plate} - {v.model}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Condutor no Momento</Label>
                <Select
                  value={responsibleDriverId}
                  onValueChange={setResponsibleDriverId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione (opcional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {usersList?.map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Data do Sinistro *</Label>
                <Input
                  type="date"
                  value={sinistroDate}
                  onChange={(e) => setSinistroDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Gravidade</Label>
                <Select value={severity} onValueChange={setSeverity}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEVERITY_LEVELS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {LABELS.severityLevels[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {isEditing && (
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SINISTRO_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {LABELS.sinistroStatuses[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Descrição do Ocorrido *</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva como o sinistro aconteceu..."
                className="min-h-[80px]"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Local</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex: Av. Brasil, km 15"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <Label>Terceiros Envolvidos</Label>
                <p className="text-sm text-muted-foreground">
                  Houve outro veículo / pessoa envolvida?
                </p>
              </div>
              <Switch
                checked={thirdPartyInvolved}
                onCheckedChange={setThirdPartyInvolved}
              />
            </div>

            {thirdPartyInvolved && (
              <div className="space-y-2">
                <Label>Dados dos Terceiros</Label>
                <Textarea
                  value={thirdPartyDetails}
                  onChange={(e) => setThirdPartyDetails(e.target.value)}
                  placeholder="Nome, placa, contato, seguradora do terceiro..."
                  className="min-h-[60px]"
                />
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Seguradora</Label>
                <Input
                  value={insurerName}
                  onChange={(e) => setInsurerName(e.target.value)}
                  placeholder="Nome da seguradora"
                  maxLength={255}
                />
              </div>
              <div className="space-y-2">
                <Label>Nº do Aviso de Sinistro</Label>
                <Input
                  value={claimNumber}
                  onChange={(e) => setClaimNumber(e.target.value)}
                  placeholder="Nº na seguradora"
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label>Nº do B.O.</Label>
                <Input
                  value={policeReport}
                  onChange={(e) => setPoliceReport(e.target.value)}
                  placeholder="Boletim de ocorrência"
                  maxLength={100}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Prejuízo Estimado (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                  placeholder="0,00"
                />
              </div>
              <div className="space-y-2">
                <Label>Franquia (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={deductibleAmount}
                  onChange={(e) => setDeductibleAmount(e.target.value)}
                  placeholder="0,00"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Observações adicionais..."
                className="min-h-[60px]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" asChild>
                <Link to="/sinistros">Cancelar</Link>
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {isEditing ? "Salvar Alterações" : "Registrar Sinistro"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
