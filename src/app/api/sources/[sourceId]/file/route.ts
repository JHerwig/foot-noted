import { getCurrentUser } from "@/features/auth";
import { readSourceFile } from "@/features/sources";
import { ownerOfSource } from "../../../../_lib/notebooks";
import { getSourceFileContext } from "../../../../_lib/sources";
import { getUserGateway } from "../../../../_lib/session";

export const dynamic = "force-dynamic";

const STATUS = { unauthorized: 401, notFound: 404, unavailable: 503 } as const;

// The bucket is private, so the viewer gets the file from here. The ownership check is the same
// one every other source access goes through.
export async function GET(
  _request: Request,
  { params }: Readonly<{ params: Promise<{ sourceId: string }> }>,
): Promise<Response> {
  const user = await getCurrentUser({ users: await getUserGateway() });
  if (!user) return new Response(null, { status: STATUS.unauthorized });

  const { sourceId } = await params;
  const result = await readSourceFile(
    sourceId,
    getSourceFileContext(await ownerOfSource(user, sourceId)),
  );
  if (result.status === "not-found") return new Response(null, { status: STATUS.notFound });
  if (result.status === "unavailable") return new Response(null, { status: STATUS.unavailable });

  return new Response(Buffer.from(result.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
