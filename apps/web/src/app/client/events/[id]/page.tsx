import { notFound } from "next/navigation";
import { z } from "zod";
import { CatalogPage } from "@/features/catalog/catalog-pages";

export default async function ClientEvent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  return <CatalogPage admin={false} id={id.data} />;
}
