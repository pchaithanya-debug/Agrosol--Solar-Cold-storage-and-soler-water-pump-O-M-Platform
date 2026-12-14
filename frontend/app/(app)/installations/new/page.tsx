"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertCircle, Building2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import type { Installation, InstallationType, User } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/misc";

const num = (value: string): number | undefined => (value.trim() === "" ? undefined : Number(value));

export default function NewInstallationPage() {
  const { user } = useAuth();
  const router = useRouter();
  const canCreate = user && ["SUPER_ADMIN", "OWNER"].includes(user.role);

  const [type, setType] = useState<InstallationType>("COLD_STORAGE");
  const [name, setName] = useState("");
  const [capacityKwp, setCapacityKwp] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [installedAt, setInstalledAt] = useState("");
  const [owner, setOwner] = useState("");
  const [farmer, setFarmer] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [village, setVillage] = useState("");
  const [latitude, setLatitude] = useState("18.5204");
  const [longitude, setLongitude] = useState("73.8567");
  const [notes, setNotes] = useState("");

  const [capacityTonnes, setCapacityTonnes] = useState("");
  const [product, setProduct] = useState("Potato");
  const [minTemperature, setMinTemperature] = useState("2");
  const [maxTemperature, setMaxTemperature] = useState("8");
  const [minHumidity, setMinHumidity] = useState("80");
  const [maxHumidity, setMaxHumidity] = useState("95");
  const [coolingUnitModel, setCoolingUnitModel] = useState("");

  const [pumpModel, setPumpModel] = useState("");
  const [ratedFlowLpm, setRatedFlowLpm] = useState("");
  const [headMeters, setHeadMeters] = useState("");
  const [motorRatedKw, setMotorRatedKw] = useState("");
  const [serviceIntervalHours, setServiceIntervalHours] = useState("500");

  const [error, setError] = useState<string | null>(null);

  const people = useQuery({
    queryKey: qk.userOptions("OWNER,FARMER"),
    queryFn: () => api.get<User[]>("/users/options", { roles: "OWNER,FARMER" }),
    enabled: Boolean(canCreate),
  });

  const owners = (people.data ?? []).filter((person) => person.role === "OWNER" || person.role === "FARMER");
  const farmers = (people.data ?? []).filter((person) => person.role === "FARMER");

  const create = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post<Installation>("/installations", payload),
    onSuccess: (installation) => {
      toast.success(`${installation.name} registered`);
      router.push(`/installations/${installation.id}`);
    },
    onError: (mutationError: Error) => setError(mutationError.message),
  });

  if (!canCreate) {
    return (
      <div className="space-y-5">
        <PageHeader title="New installation" backHref="/installations" backLabel="Back to installations" />
        <div className="rounded-xl border border-ink-200 bg-surface shadow-card">
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title="Not available"
            description="Only administrators and infrastructure owners can register installations."
          />
        </div>
      </div>
    );
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setError("Enter a valid latitude and longitude.");
      return;
    }

    const payload: Record<string, unknown> = {
      name: name.trim(),
      type,
      capacityKwp: num(capacityKwp),
      manufacturer: manufacturer.trim() || undefined,
      installedAt: installedAt || undefined,
      owner: user?.role === "SUPER_ADMIN" && owner ? owner : undefined,
      farmer: farmer || undefined,
      location: {
        village: village.trim() || undefined,
        district: district.trim() || undefined,
        state: state.trim() || undefined,
        latitude: lat,
        longitude: lng,
      },
      notes: notes.trim() || undefined,
    };

    if (type === "COLD_STORAGE") {
      payload.coldStorage = {
        capacityTonnes: num(capacityTonnes),
        product: product.trim() || undefined,
        minTemperature: num(minTemperature),
        maxTemperature: num(maxTemperature),
        minHumidity: num(minHumidity),
        maxHumidity: num(maxHumidity),
        coolingUnitModel: coolingUnitModel.trim() || undefined,
      };
    } else {
      payload.waterPump = {
        pumpModel: pumpModel.trim() || undefined,
        ratedFlowLpm: num(ratedFlowLpm),
        headMeters: num(headMeters),
        motorRatedKw: num(motorRatedKw),
        serviceIntervalHours: num(serviceIntervalHours),
      };
    }

    create.mutate(payload);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Register installation"
        description="Provision a new solar cold storage or water pump asset. Sensors and preventive schedules are created automatically."
        backHref="/installations"
        backLabel="Back to installations"
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        <section className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card sm:p-5">
          <h2 className="text-sm font-semibold text-ink-900">Asset details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Installation name" htmlFor="name" required className="sm:col-span-2">
              <Input
                id="name"
                required
                minLength={2}
                placeholder="e.g. Nashik Potato Cold Storage"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field label="Asset type" htmlFor="type" required>
              <Select id="type" value={type} onChange={(event) => setType(event.target.value as InstallationType)}>
                <option value="COLD_STORAGE">Cold storage</option>
                <option value="WATER_PUMP">Solar water pump</option>
              </Select>
            </Field>
            <Field label="Solar capacity (kWp)" htmlFor="capacityKwp">
              <Input
                id="capacityKwp"
                type="number"
                min="0"
                step="0.1"
                placeholder="e.g. 25"
                value={capacityKwp}
                onChange={(event) => setCapacityKwp(event.target.value)}
              />
            </Field>
            <Field label="Manufacturer" htmlFor="manufacturer">
              <Input
                id="manufacturer"
                placeholder="e.g. Tata Power Solar"
                value={manufacturer}
                onChange={(event) => setManufacturer(event.target.value)}
              />
            </Field>
            <Field label="Installed on" htmlFor="installedAt">
              <Input
                id="installedAt"
                type="date"
                value={installedAt}
                onChange={(event) => setInstalledAt(event.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card sm:p-5">
          <h2 className="text-sm font-semibold text-ink-900">Ownership</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {user?.role === "SUPER_ADMIN" ? (
              <Field label="Owner" htmlFor="owner" hint="Defaults to your administrator account">
                <Select id="owner" value={owner} onChange={(event) => setOwner(event.target.value)}>
                  <option value="">Me (administrator)</option>
                  {owners.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name} · {person.email}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <Field label="Owner" htmlFor="owner-readonly">
                <Input id="owner-readonly" value={`${user?.name} (you)`} readOnly disabled />
              </Field>
            )}
            <Field label="Assigned farmer" htmlFor="farmer" hint="Optional — the farmer gains access to this site">
              <Select id="farmer" value={farmer} onChange={(event) => setFarmer(event.target.value)}>
                <option value="">No farmer assigned</option>
                {farmers.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} · {person.email}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </section>

        <section className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card sm:p-5">
          <h2 className="text-sm font-semibold text-ink-900">Location</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Village" htmlFor="village">
              <Input id="village" value={village} onChange={(event) => setVillage(event.target.value)} />
            </Field>
            <Field label="District" htmlFor="district">
              <Input id="district" value={district} onChange={(event) => setDistrict(event.target.value)} />
            </Field>
            <Field label="State" htmlFor="state">
              <Input id="state" value={state} onChange={(event) => setState(event.target.value)} />
            </Field>
            <Field label="Latitude" htmlFor="latitude" required>
              <Input
                id="latitude"
                type="number"
                step="0.0001"
                required
                min="-90"
                max="90"
                value={latitude}
                onChange={(event) => setLatitude(event.target.value)}
              />
            </Field>
            <Field label="Longitude" htmlFor="longitude" required>
              <Input
                id="longitude"
                type="number"
                step="0.0001"
                required
                min="-180"
                max="180"
                value={longitude}
                onChange={(event) => setLongitude(event.target.value)}
              />
            </Field>
          </div>
        </section>

        {type === "COLD_STORAGE" ? (
          <section className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card sm:p-5">
            <h2 className="text-sm font-semibold text-ink-900">Cold storage specification</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Capacity (tonnes)" htmlFor="capacityTonnes">
                <Input
                  id="capacityTonnes"
                  type="number"
                  min="0"
                  value={capacityTonnes}
                  onChange={(event) => setCapacityTonnes(event.target.value)}
                />
              </Field>
              <Field label="Stored product" htmlFor="product">
                <Input id="product" value={product} onChange={(event) => setProduct(event.target.value)} />
              </Field>
              <Field label="Cooling unit model" htmlFor="coolingUnitModel">
                <Input
                  id="coolingUnitModel"
                  value={coolingUnitModel}
                  onChange={(event) => setCoolingUnitModel(event.target.value)}
                />
              </Field>
              <Field label="Min temperature (°C)" htmlFor="minTemperature">
                <Input
                  id="minTemperature"
                  type="number"
                  step="0.1"
                  value={minTemperature}
                  onChange={(event) => setMinTemperature(event.target.value)}
                />
              </Field>
              <Field label="Max temperature (°C)" htmlFor="maxTemperature">
                <Input
                  id="maxTemperature"
                  type="number"
                  step="0.1"
                  value={maxTemperature}
                  onChange={(event) => setMaxTemperature(event.target.value)}
                />
              </Field>
              <Field label="Min humidity (%)" htmlFor="minHumidity">
                <Input
                  id="minHumidity"
                  type="number"
                  min="0"
                  max="100"
                  value={minHumidity}
                  onChange={(event) => setMinHumidity(event.target.value)}
                />
              </Field>
              <Field label="Max humidity (%)" htmlFor="maxHumidity">
                <Input
                  id="maxHumidity"
                  type="number"
                  min="0"
                  max="100"
                  value={maxHumidity}
                  onChange={(event) => setMaxHumidity(event.target.value)}
                />
              </Field>
            </div>
          </section>
        ) : (
          <section className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card sm:p-5">
            <h2 className="text-sm font-semibold text-ink-900">Water pump specification</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Pump model" htmlFor="pumpModel">
                <Input id="pumpModel" value={pumpModel} onChange={(event) => setPumpModel(event.target.value)} />
              </Field>
              <Field label="Rated flow (L/min)" htmlFor="ratedFlowLpm">
                <Input
                  id="ratedFlowLpm"
                  type="number"
                  min="0"
                  value={ratedFlowLpm}
                  onChange={(event) => setRatedFlowLpm(event.target.value)}
                />
              </Field>
              <Field label="Head (metres)" htmlFor="headMeters">
                <Input
                  id="headMeters"
                  type="number"
                  min="0"
                  value={headMeters}
                  onChange={(event) => setHeadMeters(event.target.value)}
                />
              </Field>
              <Field label="Motor rating (kW)" htmlFor="motorRatedKw">
                <Input
                  id="motorRatedKw"
                  type="number"
                  min="0"
                  step="0.1"
                  value={motorRatedKw}
                  onChange={(event) => setMotorRatedKw(event.target.value)}
                />
              </Field>
              <Field label="Service interval (hours)" htmlFor="serviceIntervalHours">
                <Input
                  id="serviceIntervalHours"
                  type="number"
                  min="1"
                  value={serviceIntervalHours}
                  onChange={(event) => setServiceIntervalHours(event.target.value)}
                />
              </Field>
            </div>
          </section>
        )}

        <section className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card sm:p-5">
          <Field label="Notes" htmlFor="notes">
            <Textarea
              id="notes"
              placeholder="Any installation context, commissioning notes or access instructions."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Field>
        </section>

        {error ? (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => router.push("/installations")}>
            Cancel
          </Button>
          <Button type="submit" isLoading={create.isPending}>
            Register installation
          </Button>
        </div>
      </form>
    </div>
  );
}
