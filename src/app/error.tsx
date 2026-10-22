"use client";

import { useEffect } from "react";
import Button, { ButtonLink } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <span className="inline-grid place-items-center w-14 h-14 rounded-xl bg-danger-50 text-danger mb-5">
        <Icon name="error" size={28} />
      </span>
      <h1 className="text-[1.5rem] font-extrabold">Noe gikk galt</h1>
      <p className="mt-2 text-[0.9375rem] text-steel">
        Siden kunne ikke vises. Prøv igjen, eller gå tilbake til oversikten over kalkulatorer.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button variant="primary" icon="refresh" onClick={reset}>Prøv igjen</Button>
        <ButtonLink href="/kalkulatorer" variant="secondary">Alle kalkulatorer</ButtonLink>
      </div>
    </div>
  );
}
