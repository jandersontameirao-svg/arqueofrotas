import { useEffect, useState, useRef } from "react";
import { useLocation, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { PageHeader, Breadcrumb } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Car,
  Loader2,
  Bot,
  Upload,
  CheckCircle,
  Sparkles,
  Camera,
  Trash2,
  Image as ImageIcon,
} from "lucide-react";
import { LABELS, VEHICLE_TYPES, VEHICLE_STATUSES } from "@shared/const";
import { fileToUploadDataUrl } from "@/lib/image";

const PHOTO_TYPES = [
  { key: "frente", label: "Frente" },
  { key: "traseira", label: "Traseira" },
  { key: "lateral_esquerda", label: "Lateral Esquerda" },
  { key: "lateral_direita", label: "Lateral Direita" },
  { key: "interior", label: "Interior" },
] as const;

type PhotoType = (typeof PHOTO_TYPES)[number]["key"];

// Seção de fotos do veículo, disponível também na tela de Editar para ficar à
// mão (antes só existia no detalhe do veículo). Reusa vehiclePhotos.upsert, que
// persiste em evidenceFiles e serve em /api/evidence/:id.
function VehiclePhotosSection({ vehicleId }: { vehicleId: number }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedType, setSelectedType] = useState<PhotoType | null>(null);
  const [uploadingType, setUploadingType] = useState<PhotoType | null>(null);

  const { data: photos, refetch } = trpc.vehiclePhotos.listByVehicle.useQuery(
    { vehicleId },
    { enabled: Number.isFinite(vehicleId) && vehicleId > 0 }
  );

  const uploadMutation = trpc.vehiclePhotos.upsert.useMutation({
    onSuccess: () => {
      toast.success("Foto enviada com sucesso!");
      refetch();
      setUploadingType(null);
    },
    onError: error => {
      toast.error("Erro ao enviar foto", { description: error.message });
      setUploadingType(null);
    },
  });

  const deleteMutation = trpc.vehiclePhotos.delete.useMutation({
    onSuccess: () => {
      toast.success("Foto removida com sucesso!");
      refetch();
    },
    onError: error => {
      toast.error("Erro ao remover foto", { description: error.message });
    },
  });

  const pickFor = (type: PhotoType) => {
    setSelectedType(type);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedType) return;
    setUploadingType(selectedType);
    try {
      const photoData = await fileToUploadDataUrl(file);
      await uploadMutation.mutateAsync({
        vehicleId,
        photoType: selectedType,
        photoData,
        photoFileName: file.name,
      });
    } catch (error) {
      toast.error("Erro ao enviar foto", {
        description: error instanceof Error ? error.message : undefined,
      });
      setUploadingType(null);
    }
    e.target.value = "";
    setSelectedType(null);
  };

  const getPhoto = (type: PhotoType) => photos?.find(p => p.photoType === type);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Camera className="h-5 w-5" />
          Fotos do Veículo
        </CardTitle>
      </CardHeader>
      <CardContent>
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
        />
        <p className="text-sm text-muted-foreground mb-6">
          Envie fotos dos cinco ângulos do veículo — do computador ou do celular.
          A imagem é otimizada automaticamente antes de subir.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {PHOTO_TYPES.map(({ key, label }) => {
            const photo = getPhoto(key);
            const isUploading = uploadingType === key;
            return (
              <div key={key}>
                <p className="text-sm font-medium mb-2 text-center">{label}</p>
                <div className="aspect-square rounded-lg border-2 border-dashed border-muted-foreground/25 overflow-hidden bg-muted/50 relative">
                  {photo ? (
                    <>
                      <img
                        src={photo.photoUrl}
                        alt={label}
                        className="w-full h-full object-cover"
                      />
                      {isUploading && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <Loader2 className="h-8 w-8 animate-spin text-white" />
                        </div>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => pickFor(key)}
                      disabled={isUploading}
                      className="w-full h-full flex flex-col items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50"
                    >
                      {isUploading ? (
                        <Loader2 className="h-8 w-8 animate-spin" />
                      ) : (
                        <>
                          <ImageIcon className="h-8 w-8 mb-2" />
                          <span className="text-xs">Clique para adicionar</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                {photo && (
                  <div className="mt-2 flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      disabled={isUploading}
                      onClick={() => pickFor(key)}
                    >
                      {isUploading ? (
                        <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4 mr-1" />
                      )}
                      Trocar
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      aria-label="Remover foto"
                      disabled={isUploading}
                      onClick={() => {
                        if (confirm("Tem certeza que deseja remover esta foto?")) {
                          deleteMutation.mutate({ id: photo.id });
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

type VehicleFormData = {
  plate: string;
  fleetNumber: string;
  model: string;
  brand: string;
  year: number;
  color: string;
  vehicleType: (typeof VEHICLE_TYPES)[number];
  status: (typeof VEHICLE_STATUSES)[number];
  unitId?: number;
  currentResponsibleId?: number;
  chassi: string;
  renavam: string;
  currentKm: number;
  observations: string;
};

export function VehicleFormPage() {
  const [, navigate] = useLocation();
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);

  const [formData, setFormData] = useState<VehicleFormData>({
    plate: "",
    fleetNumber: "",
    model: "",
    brand: "",
    year: new Date().getFullYear(),
    color: "",
    vehicleType: "carro",
    status: "ativo",
    chassi: "",
    renavam: "",
    currentKm: 0,
    observations: "",
  });

  const [statusReason, setStatusReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuccess, setAiSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const extractMutation = trpc.vehicleAI.extractFromDocument.useMutation({
    onSuccess: result => {
      setAiLoading(false);
      if (result.success && result.data) {
        setAiSuccess(true);
        setFormData(prev => ({
          ...prev,
          plate: result.data!.plate || prev.plate,
          brand: result.data!.brand || prev.brand,
          model: result.data!.model || prev.model,
          year: result.data!.year || prev.year,
          color: result.data!.color || prev.color,
          chassi: result.data!.chassi || prev.chassi,
          renavam: result.data!.renavam || prev.renavam,
          vehicleType:
            (result.data!.vehicleType as (typeof VEHICLE_TYPES)[number]) ||
            prev.vehicleType,
        }));
        toast.success("Dados extraídos com sucesso! Revise os campos abaixo.");
      } else {
        toast.error(
          result.error ||
            "Não foi possível extrair os dados. Preencha manualmente."
        );
      }
    },
    onError: error => {
      setAiLoading(false);
      toast.error(error.message || "Erro ao processar documento");
    },
  });

  const handleAIUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAiLoading(true);
    setAiSuccess(false);

    const buffer = await file.arrayBuffer();
    const base64 = btoa(
      new Uint8Array(buffer).reduce(
        (data, byte) => data + String.fromCharCode(byte),
        ""
      )
    );

    extractMutation.mutate({
      imageBase64: base64,
      mimeType: file.type,
    });
  };

  const { data: vehicle, isLoading: vehicleLoading } =
    trpc.vehicles.getById.useQuery({ id: Number(id) }, { enabled: isEditing });

  const { data: units } = trpc.units.listActive.useQuery();
  const { data: responsibles } = trpc.users.listActive.useQuery();

  const utils = trpc.useUtils();

  const createMutation = trpc.vehicles.create.useMutation({
    onSuccess: data => {
      toast.success("Veículo cadastrado com sucesso!");
      utils.vehicles.list.invalidate();
      navigate(`/vehicles/${data.id}`);
    },
    onError: error => {
      toast.error(error.message || "Erro ao cadastrar veículo");
    },
  });

  const updateMutation = trpc.vehicles.update.useMutation({
    onSuccess: () => {
      toast.success("Veículo atualizado com sucesso!");
      utils.vehicles.list.invalidate();
      utils.vehicles.getById.invalidate({ id: Number(id) });
      navigate(`/vehicles/${id}`);
    },
    onError: error => {
      toast.error(error.message || "Erro ao atualizar veículo");
    },
  });

  useEffect(() => {
    if (vehicle) {
      setFormData({
        plate: vehicle.plate,
        fleetNumber: (vehicle as { fleetNumber?: string | null }).fleetNumber ?? "",
        model: vehicle.model,
        brand: vehicle.brand ?? "",
        year: vehicle.year,
        color: vehicle.color ?? "",
        vehicleType: vehicle.vehicleType,
        status: vehicle.status,
        unitId: vehicle.unitId ?? undefined,
        currentResponsibleId:
          (vehicle as { currentResponsibleId?: number | null })
            .currentResponsibleId ?? undefined,
        chassi: vehicle.chassi ?? "",
        renavam: vehicle.renavam ?? "",
        currentKm: vehicle.currentKm ?? 0,
        observations: vehicle.observations ?? "",
      });
    }
  }, [vehicle]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.plate || formData.plate.length < 7) {
      newErrors.plate = "Placa deve ter pelo menos 7 caracteres";
    }
    if (!formData.model) {
      newErrors.model = "Modelo é obrigatório";
    }
    if (
      !formData.year ||
      formData.year < 1900 ||
      formData.year > new Date().getFullYear() + 1
    ) {
      newErrors.year = "Ano inválido";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    const data = {
      ...formData,
      plate: formData.plate.toUpperCase().replace(/[^A-Z0-9]/g, ""),
      fleetNumber: formData.fleetNumber?.trim() || (isEditing ? null : undefined),
      brand: formData.brand || undefined,
      color: formData.color || undefined,
      chassi: formData.chassi || undefined,
      renavam: formData.renavam || undefined,
      observations: formData.observations || undefined,
      currentKm: formData.currentKm || undefined,
      currentResponsibleId:
        formData.currentResponsibleId ?? (isEditing ? null : undefined),
    };

    if (isEditing) {
      updateMutation.mutate({
        id: Number(id),
        ...data,
        statusReason: statusReason || undefined,
      });
    } else {
      createMutation.mutate({
        ...data,
        statusReason: statusReason || undefined,
      });
    }
  };

  const handleChange = (
    field: keyof VehicleFormData,
    value: string | number | undefined
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  if (isEditing && vehicleLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Veículos", href: "/vehicles" },
          { label: isEditing ? "Editar" : "Novo Veículo" },
        ]}
      />

      <PageHeader
        title={isEditing ? `Editar ${vehicle?.plate}` : "Novo Veículo"}
        description={
          isEditing
            ? "Atualize os dados do veículo"
            : "Cadastre um novo veículo na frota"
        }
        icon={Car}
        backLink="/vehicles"
      />

      {/* Seção de Cadastro por IA */}
      {!isEditing && (
        <Card className="border-primary/30 bg-gradient-to-r from-primary/5 to-transparent">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-primary">
              <Sparkles className="h-5 w-5" />
              Cadastro Rápido por IA
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Envie uma foto do CRLV ou documento do veículo e a IA preencherá
              os campos automaticamente.
            </p>
            {aiSuccess ? (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800">
                <CheckCircle className="h-5 w-5 text-green-600 shrink-0" />
                <div>
                  <p className="font-medium text-green-800 dark:text-green-200 text-sm">
                    Dados extraídos com sucesso!
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-400">
                    Revise e corrija os campos abaixo antes de salvar.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto text-green-700"
                  onClick={() => {
                    setAiSuccess(false);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  Enviar outro
                </Button>
              </div>
            ) : (
              <div
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                  aiLoading
                    ? "border-primary/50 bg-primary/5"
                    : "hover:border-primary/50 hover:bg-primary/5"
                }`}
                onClick={() => !aiLoading && fileInputRef.current?.click()}
              >
                {aiLoading ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-sm font-medium">
                      Analisando documento...
                    </p>
                    <p className="text-xs text-muted-foreground">
                      A IA está extraindo os dados do veículo
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex items-center gap-2">
                      <Bot className="h-6 w-6 text-primary" />
                      <Upload className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-sm font-medium">
                      Clique para enviar foto do documento
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Aceita: JPG, PNG, WebP (máx. 10MB)
                    </p>
                  </div>
                )}
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleAIUpload}
            />
          </CardContent>
        </Card>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Informações Básicas</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="plate">Placa *</Label>
              <Input
                id="plate"
                value={formData.plate}
                onChange={e => handleChange("plate", e.target.value)}
                placeholder="ABC1D23"
                className="uppercase"
                maxLength={8}
              />
              {errors.plate && (
                <p className="text-sm text-destructive">{errors.plate}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="fleetNumber">Nº da Viatura</Label>
              <Input
                id="fleetNumber"
                value={formData.fleetNumber}
                onChange={e => handleChange("fleetNumber", e.target.value)}
                placeholder="Ex: 101"
                maxLength={20}
              />
              <p className="text-xs text-muted-foreground">
                Identificador interno da frota (opcional)
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="vehicleType">Tipo *</Label>
              <Select
                value={formData.vehicleType}
                onValueChange={v =>
                  handleChange(
                    "vehicleType",
                    v as (typeof VEHICLE_TYPES)[number]
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {VEHICLE_TYPES.map(type => (
                    <SelectItem key={type} value={type}>
                      {LABELS.vehicleTypes[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="brand">Marca</Label>
              <Input
                id="brand"
                value={formData.brand}
                onChange={e => handleChange("brand", e.target.value)}
                placeholder="Ex: Volkswagen"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="model">Modelo *</Label>
              <Input
                id="model"
                value={formData.model}
                onChange={e => handleChange("model", e.target.value)}
                placeholder="Ex: Gol 1.6"
              />
              {errors.model && (
                <p className="text-sm text-destructive">{errors.model}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="year">Ano *</Label>
              <Input
                id="year"
                type="number"
                value={formData.year}
                onChange={e => handleChange("year", Number(e.target.value))}
                min={1900}
                max={new Date().getFullYear() + 1}
              />
              {errors.year && (
                <p className="text-sm text-destructive">{errors.year}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="color">Cor</Label>
              <Input
                id="color"
                value={formData.color}
                onChange={e => handleChange("color", e.target.value)}
                placeholder="Ex: Branco"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Identificação</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="chassi">Chassi</Label>
              <Input
                id="chassi"
                value={formData.chassi}
                onChange={e => handleChange("chassi", e.target.value)}
                placeholder="Número do chassi"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="renavam">Renavam</Label>
              <Input
                id="renavam"
                value={formData.renavam}
                onChange={e => handleChange("renavam", e.target.value)}
                placeholder="Número do Renavam"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Operacional</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              {((isEditing && vehicle && formData.status !== vehicle.status) ||
                (!isEditing && formData.status !== "ativo")) && (
                <label className="block">
                  Motivo da mudança de situação
                  <input
                    className="w-full rounded border p-2"
                    required
                    minLength={3}
                    value={statusReason}
                    onChange={e => setStatusReason(e.target.value)}
                  />
                </label>
              )}
              <Label htmlFor="status">Status *</Label>
              <Select
                value={formData.status}
                onValueChange={v =>
                  handleChange("status", v as (typeof VEHICLE_STATUSES)[number])
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o status" />
                </SelectTrigger>
                <SelectContent>
                  {VEHICLE_STATUSES.map(status => (
                    <SelectItem key={status} value={status}>
                      {LABELS.vehicleStatuses[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="unitId">Unidade</Label>
              <Select
                value={formData.unitId?.toString() ?? "none"}
                onValueChange={v =>
                  handleChange(
                    "unitId",
                    v && v !== "none" ? Number(v) : undefined
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a unidade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhuma</SelectItem>
                  {units?.map(unit => (
                    <SelectItem key={unit.id} value={unit.id.toString()}>
                      {unit.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="currentResponsibleId">Responsável Atual</Label>
              <Select
                value={formData.currentResponsibleId?.toString() ?? "none"}
                onValueChange={v =>
                  handleChange(
                    "currentResponsibleId",
                    v && v !== "none" ? Number(v) : undefined
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o responsável" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {responsibles?.map(person => (
                    <SelectItem key={person.id} value={person.id.toString()}>
                      {person.name ?? person.email ?? `Usuário ${person.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Condutor/colaborador responsável pelo veículo
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="currentKm">Km Atual</Label>
              <Input
                id="currentKm"
                type="number"
                value={formData.currentKm}
                onChange={e =>
                  handleChange("currentKm", Number(e.target.value))
                }
                min={0}
              />
              <p className="text-xs text-muted-foreground">
                Quilometragem atual do veículo
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Observações</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.observations}
              onChange={e => handleChange("observations", e.target.value)}
              placeholder="Observações adicionais sobre o veículo..."
              rows={4}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/vehicles")}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {isEditing ? "Salvar Alterações" : "Cadastrar Veículo"}
          </Button>
        </div>
      </form>

      {isEditing && id && <VehiclePhotosSection vehicleId={Number(id)} />}
    </div>
  );
}
