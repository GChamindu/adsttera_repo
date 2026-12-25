import { VideosView } from "@/components/VideosView";

export default async function VideosPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const params = await searchParams;
  return <VideosView initialRef={params.ref} />;
}
