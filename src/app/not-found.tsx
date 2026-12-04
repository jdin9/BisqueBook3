import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="font-display text-3xl font-semibold">Cracked in the kiln</h1>
      <p className="mt-2 text-muted">We couldn&apos;t find that page.</p>
      <Link href="/" className="btn-primary mt-6">Back home</Link>
    </div>
  );
}
