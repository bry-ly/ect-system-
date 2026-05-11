import { notFound } from "next/navigation";
import { getSessionDetail } from "../actions";
import SessionDetailClient from "./session-detail-client";

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getSessionDetail(id);
  if (!detail) notFound();

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const shareUrl = `${appUrl}/a/${detail.token}`;
  return <SessionDetailClient session={detail} shareUrl={shareUrl} />;
}
