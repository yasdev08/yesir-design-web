"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Segmented } from "@/components/ui/controls";
import { Confirm } from "@/components/ui/dialog";
import type { Finance } from "@/domain/types";
import { setTheme, useTheme } from "@/lib/theme";
import { useApp } from "@/store/app-store";
import { exportBackup, importBackup } from "@/store/backup";
import { cloudEnabled, cloudUser, loadFromCloud, saveToCloud, signIn, signOut } from "@/store/cloud";

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function Block({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t border-line py-7 first:border-0 first:pt-0 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div><h2 className="text-lg">{title}</h2>{text && <p className="mt-1 text-muted">{text}</p>}</div>
      <div className="max-w-2xl">{children}</div>
    </section>
  );
}

export function SettingsView() {
  const s = useApp((x) => x.settings);
  const hasDemo = useApp((x) => x.properties.some((p) => p.origin === "demo"));
  const { setSettings, loadDemo, removeDemo } = useApp.getState();
  const theme = useTheme();
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const D = (label: string, key: keyof Finance, unit: string, step: number) => <Field key={key} label={label}>{(id) => <NumberInput id={id} value={s.defaults[key] as number} step={step} unit={unit} max={unit === "DA" ? 1e8 : 36} onCommit={(v) => setSettings({ defaults: { ...s.defaults, [key]: v } })} />}</Field>;

  const save = async () => {
    setBusy(true);
    try {
      const { blob, videos } = await exportBackup();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `yesir-spaces-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      toast.success(videos ? `Backup saved. ${videos} video${videos > 1 ? "s are" : " is"} not included.` : "Backup saved.");
    } catch (e) {
      toast.error(message(e));
    }
    setBusy(false);
  };
  const restore = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const n = await importBackup(pending);
      toast.success(`Restored ${n} ${n === 1 ? "property" : "properties"}.`);
    } catch (e) {
      toast.error(message(e));
    }
    setPending(null);
    setBusy(false);
  };

  return (
    <Page title="Settings">
      <Block title="Appearance"><Segmented label="Theme" value={theme} onChange={setTheme} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} /></Block>
      <Block title="What you’re looking for" text="Every property is scored against these limits.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Most you’d pay per month" hint="Rent, electricity, internet and charges">{(id) => <NumberInput id={id} value={s.maxMonthly} step={5000} unit="DA" onCommit={(maxMonthly) => setSettings({ maxMonthly })} />}</Field>
          <Field label="Most you’d pay to open" hint="Deposit, prepaid rent, fees, works and furniture">{(id) => <NumberInput id={id} value={s.maxInitial} step={50000} unit="DA" onCommit={(maxInitial) => setSettings({ maxInitial })} />}</Field>
          <Field label="Smallest useful area">{(id) => <NumberInput id={id} value={s.minArea} step={5} unit="m²" onCommit={(minArea) => setSettings({ minArea })} />}</Field>
          <div><p className="mb-1 text-[13px] font-medium">Workstations you need</p><Segmented label="Workstations" value={String(s.workstations) as "2" | "3"} onChange={(v) => setSettings({ workstations: v === "3" ? 3 : 2 })} options={[{ value: "2", label: "2" }, { value: "3", label: "3" }]} /></div>
        </div>
      </Block>
      <Block title="Default costs" text="Used for each new property. Existing ones keep their own figures.">
        <div className="grid gap-4 sm:grid-cols-2">
          {D("Deposit", "depositMonths", "months", 1)}{D("Rent paid in advance", "advanceMonths", "months", 1)}{D("Agency fee", "agencyMonths", "months", 0.5)}{D("Notary and paperwork", "adminFees", "DA", 1000)}
          {D("Electricity per month", "electricity", "DA", 500)}{D("Internet per month", "internet", "DA", 500)}{D("Water per month", "water", "DA", 500)}{D("Furnishing before you plan it", "furnishingManual", "DA", 10000)}
        </div>
      </Block>
      <Block title="Your data" text="Properties, layouts and photos are stored in this browser only. Clearing its data erases them, so keep a backup.">
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={busy}>Export a backup</Button>
          <Button onClick={() => file.current?.click()} disabled={busy}>Restore a backup</Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file" onChange={(e) => { setPending(e.target.files?.[0] ?? null); e.target.value = ""; }} />
        </div>
        {pending && (
          <div className="mt-3 rounded-lg bg-warn-soft p-4 text-warn">
            <p>Restoring <strong>{pending.name}</strong> replaces every property and layout in this browser.</p>
            <div className="mt-3 flex gap-2"><Button size="sm" variant="danger" onClick={restore} disabled={busy}>Replace everything</Button><Button size="sm" onClick={() => setPending(null)}>Cancel</Button></div>
          </div>
        )}
      </Block>
      <Block title="Demo data" text="Invented places for trying the app. They are always labelled and can never be verified.">
        {hasDemo ? <Confirm trigger={<Button>Remove demo data</Button>} title="Remove all demo data?" description="Your own properties are kept." action="Remove demo data" onConfirm={removeDemo} /> : <Button onClick={loadDemo}>Load demo data</Button>}
      </Block>
      <Block title="Cloud copy" text="Optional. Use the same properties on another computer.">{cloudEnabled ? <Cloud /> : <p className="text-muted">Off. To turn it on, connect a free Supabase project by setting <code className="num text-ink">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="num text-ink">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>. The README has the steps.</p>}</Block>
    </Page>
  );
}

function Cloud() {
  const [user, setUser] = useState<string | null>();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    cloudUser().then(setUser, () => setUser(null));
  }, []);
  const run = async (f: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await f();
      toast.success(done);
    } catch (e) {
      toast.error(message(e));
    }
    setBusy(false);
  };
  if (user === undefined) return <p className="text-muted">Checking your session…</p>;
  if (!user)
    return (
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void run(() => signIn(email), "Check your inbox for the sign-in link."); }}>
        <Field label="Email">{(id) => <Input id={id} type="email" required className="w-64" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Button type="submit" variant="primary" disabled={busy}>Email me a sign-in link</Button>
      </form>
    );
  return (
    <div>
      <p className="mb-3">Signed in as <strong>{user}</strong>. Photos and videos stay in this browser.</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => run(saveToCloud, "Saved to the cloud.")}>Save to the cloud</Button>
        <Confirm trigger={<Button disabled={busy}>Load from the cloud</Button>} title="Load the cloud copy?" description="It replaces every property and layout in this browser." action="Replace with cloud copy" onConfirm={() => void run(loadFromCloud, "Loaded from the cloud.")} />
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => { await signOut(); setUser(null); }, "Signed out.")}>Sign out</Button>
      </div>
    </div>
  );
}
