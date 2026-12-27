import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Preview } from "./preview";

export const metadata: Metadata = {
  title: "Pratinjau sistem desain",
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Preview />;
}
