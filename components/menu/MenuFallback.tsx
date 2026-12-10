export function MenuFallback() {
  return (
    <div className="min-h-dvh bg-white">
      <div className="mx-auto w-full max-w-md px-4 pt-6">
        <div className="h-4 w-20 rounded bg-neutral-100" />
        <div className="mt-3 h-8 w-40 rounded bg-neutral-100" />
        <div className="mt-6 h-12 rounded-full bg-neutral-100" />
        <div className="mt-4 h-10 rounded-full bg-neutral-100" />
        <div className="mt-6 space-y-3">
          <div className="h-28 rounded-2xl bg-neutral-50" />
          <div className="h-28 rounded-2xl bg-neutral-50" />
          <div className="h-28 rounded-2xl bg-neutral-50" />
        </div>
      </div>
    </div>
  );
}
