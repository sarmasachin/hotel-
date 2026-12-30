import Link from "next/link";

export function BackToWebsite({ className }: { className?: string }) {
  return (
    <Link href="/" className={className}>
      Back to website
    </Link>
  );
}
