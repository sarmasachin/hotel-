import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-6 text-neutral-900">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-2xl font-semibold">This link is not valid</h1>
        <p className="mt-2 text-sm text-neutral-500">Ask staff for a new QR code.</p>
        <Link
          href="/annapurna?table=12"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white"
        >
          Open sample menu
        </Link>
      </div>
    </div>
  );
}
