/** Fagsymboler med senket skrift, felles for alle kalkulatorer. */
/** Symbol med senket skrift: «s_k,0» → s<sub>k,0</sub>. */
export function Symbol({ s }: { s: string }) {
  const [grunn, ...rest] = s.split("_");
  return (
    <span className="whitespace-nowrap">
      <i>{grunn}</i>
      {rest.length > 0 && <sub className="text-[0.7em]">{rest.join("_")}</sub>}
    </span>
  );
}

/** Tekst der symboler som «s_k,0» og «C_e» vises med senket skrift. */
export function MedSymboler({ tekst }: { tekst: string }) {
  const deler = tekst.split(/([A-Za-zΔμαγ]+_[a-zA-Z0-9γ]+(?:,[a-z0-9]+)?)/g);
  return <>{deler.map((d, i) => (i % 2 === 1 ? <Symbol key={i} s={d} /> : d))}</>;
}
