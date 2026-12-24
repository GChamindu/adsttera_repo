import { GalleryView } from "@/components/GalleryView";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const params = await searchParams;
  return <GalleryView initialRef={params.ref} />;
}

