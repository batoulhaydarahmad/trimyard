import { Button } from "@/components/ui";
export default function Design() {
  const roles = ["bg","surface","surface-raised","surface-hover","border","accent","danger","success","warning","track-video","track-audio","track-text","track-effect"];
  return (
    <main className="space-y-6 p-6">
      <h1 className="text-xl">Design primitives</h1>
      <section aria-label="Buttons" className="flex flex-wrap gap-2">
        {(["primary","secondary","ghost","danger"] as const).map((v) => <Button key={v} variant={v}>{v}</Button>)}
        <Button disabled>disabled</Button><Button loading>loading</Button>
      </section>
      <section aria-label="Colour roles" className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
        {roles.map((r) => <div key={r} className="rounded-md border border-border p-2 text-xs"><div className="h-8 rounded-sm" style={{ background: `var(--color-${r})` }} />{r}</div>)}
      </section>
    </main>
  );
}
