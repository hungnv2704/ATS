import { redirect } from 'next/navigation';

export default async function JobRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const q = new URLSearchParams({ job: slug });
  const ref = Array.isArray(sp.ref) ? sp.ref[0] : sp.ref;
  if (ref) q.set('ref', ref);
  redirect(`/?${q.toString()}#jobs`);
}
