export default function RoomNotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#0f1419] px-6 text-[#f4efe6]">
      <div className="w-full max-w-sm text-center" style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}>
        <h1
          className="text-3xl font-medium tracking-tight"
          style={{ fontFamily: "var(--font-hotel-display), serif" }}
        >
          Room not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#d8d0c4]">
          This link is invalid or has expired. Ask reception for help. No room details are shown.
        </p>
      </div>
    </div>
  );
}
