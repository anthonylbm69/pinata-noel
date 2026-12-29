import { Suspense } from "react";
import QuizEditor from "./QuizEditor";

async function WithId({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuizEditor key={id} id={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="text-xgrey flex min-h-dvh items-center justify-center text-2xl">Chargement…</div>}>
      <WithId params={params} />
    </Suspense>
  );
}
