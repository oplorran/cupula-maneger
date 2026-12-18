export default function CarregandoFunil() {
  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto w-full max-w-[860px]">
        <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
          <div className="animate-pulse rounded-md bg-muted" style={{ width: 220, height: 22 }} />
          <div className="animate-pulse rounded-md bg-muted" style={{ width: 320, height: 13, marginTop: 12 }} />
          <div className="animate-pulse rounded-md bg-muted" style={{ height: 38, marginTop: 20 }} />
          <div className="animate-pulse rounded-md bg-muted" style={{ height: 120, marginTop: 12 }} />
        </div>
      </div>
    </div>
  );
}
