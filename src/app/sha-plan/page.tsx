import type { Metadata } from "next";
import SHAPlanGenerator from "@/components/SHAPlanGenerator";

export const metadata: Metadata = {
  title: "SHA-plangenerator",
  description:
    "SHA-plan med prosjektinformasjon, risikoforhold, vernetiltak, fremdriftsplan og PDF-eksport, med utgangspunkt i byggherreforskriften.",
  alternates: { canonical: "/sha-plan" },
};

export default function SHAPlanPage() {
  return <SHAPlanGenerator />;
}
