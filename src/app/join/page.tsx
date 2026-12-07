import type { Metadata } from "next";
import { findStudio } from "@/app/studios/actions";
import { SubmitButton } from "@/components/form-bits";

export const metadata: Metadata = { title: "Join with a code" };

/** Enter a studio's or collection's code (e.g. from a poster in the studio). */
export default async function JoinPage({ searchParams }: PageProps<"/join">) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Join with a code</h1>
        <p className="mt-1 text-muted">Enter the 8-letter code for a studio or collection.</p>
      </div>
      {sp.wrong && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">
          That code didn&apos;t match a studio or collection. Check it with whoever gave it to you; they may have made a new one.
        </p>
      )}
      <form action={findStudio} className="card space-y-4">
        <div>
          <label htmlFor="code" className="field-label">Code</label>
          <input id="code" name="code" required autoComplete="off" autoCapitalize="characters" spellCheck={false}
            placeholder="ABCD 2345" maxLength={12} className="field-input font-mono text-xl uppercase tracking-widest" />
        </div>
        <SubmitButton className="btn-primary" pendingText="Finding it…">Find it</SubmitButton>
      </form>
    </div>
  );
}
