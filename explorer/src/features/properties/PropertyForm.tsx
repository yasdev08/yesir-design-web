"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Segmented, Select, Textarea } from "@/components/ui/controls";
import { parseAd } from "@/domain/import-ad";
import { CITIES, placeFor, PLACES } from "@/domain/places";
import { AMENITIES, CONDITION_LABEL, LIGHT_LABEL, STATUS_LABEL, TYPE_LABEL, type Availability, type City, type Condition, type Property, type PropertyType } from "@/domain/types";
import { formatDA, uid } from "@/lib/utils";
import { useApp } from "@/store/app-store";
import { deleteMedia } from "@/store/media";
import { MediaManager } from "./MediaManager";

const MapView = dynamic(() => import("../map/MapView"), { ssr: false, loading: () => <div className="h-72 rounded-lg bg-raised" /> });

function blank(defaults: Property["finance"]): Property {
  const now = new Date().toISOString();
  const [lat, lng] = placeFor("Oran", "Akid Lotfi");
  return {
    id: uid("p"), name: "", origin: "manual", type: "commercial", city: "Oran", neighborhood: "Akid Lotfi", lat, lng, pinExact: false, rent: 0, area: 0, rooms: 1, floor: 0, light: 3, condition: "good",
    amenities: [], status: "available", shortlisted: false, media: [], verification: { visited: false, priceConfirmed: false, measured: false, ownerConfirmed: false }, finance: { ...defaults }, createdAt: now, updatedAt: now,
  };
}
const safeUrl = (u: string) => {
  try {
    return ["http:", "https:"].includes(new URL(u).protocol);
  } catch {
    return false;
  }
};

export function PropertyForm({ initial: given, startMode = "manual" }: { initial?: Property; startMode?: "manual" | "import" }) {
  const router = useRouter();
  // Compare against the record as it was opened, not as it is after the first save.
  const [initial] = useState(given);
  const defaults = useApp((s) => s.settings.defaults);
  const [p, setP] = useState<Property>(() => initial ?? blank(defaults));
  const [mode, setMode] = useState(startMode);
  const [ad, setAd] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Property>) => setP((o) => ({ ...o, ...patch }));
  const fin = (patch: Partial<Property["finance"]>) => setP((o) => ({ ...o, finance: { ...o.finance, ...patch } }));

  const errors = {
    name: p.name.trim() ? "" : "Give it a name you will recognise.",
    neighborhood: p.neighborhood.trim() ? "" : "Enter the neighbourhood.",
    rent: p.rent > 0 ? "" : "Enter the monthly rent in dinars.",
    area: p.area > 0 ? "" : "Enter the surface area.",
    sourceUrl: !p.sourceUrl || safeUrl(p.sourceUrl) ? "" : "Enter a full link starting with https://",
  };
  const err = (k: keyof typeof errors) => (tried ? errors[k] : "");

  const locate = (city: City, neighborhood: string) => {
    const [lat, lng] = placeFor(city, neighborhood);
    set({ city, neighborhood, ...(p.pinExact ? {} : { lat, lng }) });
  };

  const readAd = () => {
    const a = parseAd(ad);
    const city = a.city ?? p.city;
    const neighborhood = a.neighborhood ?? (a.city && a.city !== p.city ? Object.keys(PLACES[a.city].neighborhoods)[0] : p.neighborhood);
    const [lat, lng] = placeFor(city, neighborhood);
    set({
      origin: "imported", sourceText: ad.trim(), city, neighborhood, lat, lng, pinExact: false,
      ...(a.name && !p.name ? { name: a.name } : {}), ...(a.type ? { type: a.type } : {}), ...(a.rent ? { rent: a.rent } : {}), ...(a.area ? { area: a.area } : {}), ...(a.rooms ? { rooms: a.rooms } : {}),
      ...(a.floor !== undefined ? { floor: a.floor } : {}), ...(a.phone ? { contactPhone: a.phone } : {}), ...(a.condition ? { condition: a.condition } : {}),
      amenities: [...new Set([...p.amenities, ...a.amenities])], finance: { ...p.finance, ...(a.advanceMonths ? { advanceMonths: a.advanceMonths } : {}) },
    });
    setNotes(a.notes);
    setMissing([!a.rent && "rent", !a.area && "surface area", !a.city && "city", !a.neighborhood && "neighbourhood", a.floor === undefined && "floor", !a.phone && "phone number"].filter((x): x is string => !!x));
    toast.success("Advert read. Check every field before saving.");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    const first = Object.entries(errors).find(([, v]) => v);
    if (first) {
      toast.error(first[1]);
      document.querySelector<HTMLElement>(`[data-field="${first[0]}"] input`)?.focus();
      return;
    }
    // Demo records stay demo records, whatever is edited.
    const origin = p.origin === "demo" ? "demo" : p.origin === "imported" || mode === "import" ? "imported" : "manual";
    const changed = initial && (initial.rent !== p.rent || initial.area !== p.area);
    const verification = changed ? { ...p.verification, priceConfirmed: p.verification.priceConfirmed && initial.rent === p.rent, measured: p.verification.measured && initial.area === p.area } : p.verification;
    useApp.getState().saveProperty({ ...p, name: p.name.trim(), neighborhood: p.neighborhood.trim(), origin, verification });
    if (changed && (initial.verification.priceConfirmed !== verification.priceConfirmed || initial.verification.measured !== verification.measured)) toast("Rent or area changed, so its confirmation was cleared.");
    const kept = new Set(p.media.map((m) => m.id));
    void deleteMedia((initial?.media ?? []).map((m) => m.id).filter((id) => !kept.has(id)));
    toast.success("Property saved.");
    router.push(`/properties/${p.id}`);
  };

  const cancel = () => {
    const before = new Set(initial?.media.map((m) => m.id));
    void deleteMedia(p.media.map((m) => m.id).filter((id) => !before.has(id)));
    router.back();
  };

  const group = "grid gap-x-4 gap-y-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4";
  const h = "sm:col-span-2 lg:col-span-4 text-[17px]";
  return (
    <Page title={initial ? `Edit ${initial.name}` : "Add a property"} intro={initial ? undefined : "Only the name, neighbourhood, rent and area are required. The rest can wait for the visit."}>
      {!initial && (
        <div className="mb-6 max-w-3xl">
          <Segmented label="How to add" value={mode} onChange={setMode} options={[{ value: "manual", label: "Enter it myself" }, { value: "import", label: "Import from an advert" }]} />
          {mode === "import" && (
            <div className="mt-4 space-y-3">
              <Field label="Advert text" hint="Copy the title and description from Ouedkniss, Facebook or a WhatsApp message. French and Arabic both work.">
                {(id) => <Textarea id={id} rows={6} value={ad} onChange={(e) => setAd(e.target.value)} placeholder={"Location local commercial 45 m², Akid Lotfi, RDC avec vitrine…"} />}
              </Field>
              <Button variant="primary" disabled={ad.trim().length < 10} onClick={readAd}>Read the advert</Button>
              {(notes.length > 0 || missing.length > 0) && (
                <div role="status" className="rounded-lg bg-warn-soft px-4 py-3 text-warn">
                  {notes.map((n) => <p key={n}>{n}</p>)}
                  {missing.length > 0 && <p>Not in the advert: {missing.join(", ")}. Fill these in or ask the owner.</p>}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <form onSubmit={submit} noValidate className="max-w-5xl space-y-7">
        <section className={group}>
          <h2 className={h}>The place</h2>
          <div data-field="name" className="sm:col-span-2"><Field label="Name" error={err("name")}>{(id) => <Input id={id} value={p.name} maxLength={90} onChange={(e) => set({ name: e.target.value })} />}</Field></div>
          <Field label="Type">{(id) => <Select id={id} value={p.type} onChange={(e) => set({ type: e.target.value as PropertyType })}>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <Field label="Availability">{(id) => <Select id={id} value={p.status} onChange={(e) => set({ status: e.target.value as Availability })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <div data-field="sourceUrl" className="sm:col-span-2"><Field label="Link to the listing" error={err("sourceUrl")} hint="Optional">{(id) => <Input id={id} type="url" value={p.sourceUrl ?? ""} placeholder="https://" onChange={(e) => set({ sourceUrl: e.target.value.trim() || undefined })} />}</Field></div>
        </section>

        <section className={group}>
          <h2 className={h}>Location</h2>
          <Field label="City">{(id) => <Select id={id} value={p.city} onChange={(e) => locate(e.target.value as City, Object.keys(PLACES[e.target.value as City].neighborhoods)[0])}>{CITIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <div data-field="neighborhood">
            <Field label="Neighbourhood" error={err("neighborhood")} hint="Pick one or type another">{(id) => (
              <>
                <Input id={id} list={`${id}-l`} value={p.neighborhood} onChange={(e) => locate(p.city, e.target.value)} />
                <datalist id={`${id}-l`}>{Object.keys(PLACES[p.city].neighborhoods).map((n) => <option key={n} value={n} />)}</datalist>
              </>
            )}</Field>
          </div>
          <Field label="Street or landmark" className="sm:col-span-2">{(id) => <Input id={id} value={p.address ?? ""} onChange={(e) => set({ address: e.target.value || undefined })} />}</Field>
          <div className="sm:col-span-2 lg:col-span-4">
            <MapView className="h-72 rounded-lg border border-line" pins={[{ id: p.id, lat: p.lat, lng: p.lng, label: p.pinExact ? "Exact spot" : "Drag me", title: "Drag to the building", exact: p.pinExact }]} draggable onMove={(lat, lng) => set({ lat, lng, pinExact: true })} center={p.pinExact ? undefined : [p.lat, p.lng]} />
            <p className="mt-1 text-xs text-muted">{p.pinExact ? <>You placed this pin. <button type="button" className="text-accent-ink underline" onClick={() => { const [lat, lng] = placeFor(p.city, p.neighborhood); set({ lat, lng, pinExact: false }); }}>Reset to the neighbourhood</button></> : "The pin is an approximate neighbourhood position. Drag it to the building."}</p>
          </div>
        </section>

        <section className={group}>
          <h2 className={h}>Space</h2>
          <div data-field="area"><Field label="Surface area" error={err("area")}>{(id) => <NumberInput id={id} value={p.area} max={5000} unit="m²" onCommit={(area) => set({ area })} />}</Field></div>
          <Field label="Number of rooms">{(id) => <NumberInput id={id} value={p.rooms} min={1} max={50} onCommit={(v) => set({ rooms: Math.round(v) })} />}</Field>
          <Field label="Floor" hint="0 is the ground floor">{(id) => <NumberInput id={id} value={p.floor} min={-2} max={40} onCommit={(v) => set({ floor: Math.round(v) })} />}</Field>
          <Field label="Natural light">{(id) => <Select id={id} value={p.light} onChange={(e) => set({ light: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{LIGHT_LABEL[n]}</option>)}</Select>}</Field>
          <Field label="Condition">{(id) => <Select id={id} value={p.condition} onChange={(e) => set({ condition: e.target.value as Condition })}>{Object.entries(CONDITION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <fieldset className="sm:col-span-2 lg:col-span-4">
            <legend className="mb-2 text-[13px] font-medium">Amenities</legend>
            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
              {AMENITIES.map((a) => (
                <label key={a.id} className="flex min-h-7 items-center gap-2">
                  <input type="checkbox" className="size-4 accent-accent" checked={p.amenities.includes(a.id)} onChange={(e) => set({ amenities: e.target.checked ? [...p.amenities, a.id] : p.amenities.filter((x) => x !== a.id) })} />{a.label}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className={group}>
          <h2 className={h}>Money</h2>
          <div data-field="rent"><Field label="Monthly rent" error={err("rent")} hint="In dinars. “4 millions” means 40 000 DA.">{(id) => <NumberInput id={id} value={p.rent} step={1000} unit="DA" onCommit={(rent) => set({ rent })} />}</Field></div>
          <Field label="Rent paid in advance" hint={p.rent > 0 ? `${formatDA(p.rent * p.finance.advanceMonths)} on signing` : undefined}>{(id) => <NumberInput id={id} value={p.finance.advanceMonths} max={36} unit="months" onCommit={(advanceMonths) => fin({ advanceMonths })} />}</Field>
          <Field label="Deposit">{(id) => <NumberInput id={id} value={p.finance.depositMonths} max={24} unit="months" onCommit={(depositMonths) => fin({ depositMonths })} />}</Field>
          <Field label="Agency fee" hint="0 when renting from the owner">{(id) => <NumberInput id={id} value={p.finance.agencyMonths} max={12} step={0.5} unit="months" onCommit={(agencyMonths) => fin({ agencyMonths })} />}</Field>
          <Field label="Renovation estimate">{(id) => <NumberInput id={id} value={p.finance.renovation} step={5000} unit="DA" onCommit={(renovation) => fin({ renovation })} />}</Field>
        </section>

        <section className={group}>
          <h2 className={h}>Contact and notes</h2>
          <Field label="Contact name">{(id) => <Input id={id} value={p.contactName ?? ""} autoComplete="off" onChange={(e) => set({ contactName: e.target.value || undefined })} />}</Field>
          <Field label="Phone">{(id) => <Input id={id} type="tel" value={p.contactPhone ?? ""} autoComplete="off" onChange={(e) => set({ contactPhone: e.target.value || undefined })} />}</Field>
          <Field label="They are">{(id) => <Select id={id} value={p.contactRole ?? ""} onChange={(e) => set({ contactRole: (e.target.value || undefined) as Property["contactRole"] })}><option value="">Not known</option><option value="owner">The owner</option><option value="agency">An agency</option><option value="other">Someone else</option></Select>}</Field>
          <Field label="Notes" className="sm:col-span-2 lg:col-span-4">{(id) => <Textarea id={id} value={p.notes ?? ""} onChange={(e) => set({ notes: e.target.value || undefined })} />}</Field>
        </section>

        <section className="border-t border-line pt-5">
          <h2 className="mb-3 text-[17px]">Photos, videos and floor plan</h2>
          <MediaManager media={p.media} onAdd={(m) => setP((o) => ({ ...o, media: [...o.media, m] }))} onRemove={(id) => setP((o) => ({ ...o, media: o.media.filter((m) => m.id !== id) }))} />
        </section>

        <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-line bg-bg px-4 py-3">
          <Button type="submit" variant="primary">Save property</Button>
          <Button onClick={cancel}>Cancel</Button>
        </div>
      </form>
    </Page>
  );
}
