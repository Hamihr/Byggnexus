import type { Metadata } from "next";
import SHAPlanGenerator from "@/components/SHAPlanGenerator";

export const metadata: Metadata = {
  title: "SHA-plangenerator",
  description:
    "Generer komplett SHA-plan iht. Byggherreforskriften 2009 — prosjektinformasjon, risikoanalyse, vernetiltak, fremdriftsplan og profesjonell PDF-eksport.",
  alternates: { canonical: "/sha-plan" },
};

export default function SHAPlanPage() {
  return <SHAPlanGenerator />;
}
