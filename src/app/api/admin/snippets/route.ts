import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { validSeedToken } from "@/lib/admin/seed-auth";

/**
 * Token-guarded writer for the Code snippets global. The admin UI is the normal
 * way in; this exists so the snippet injection can be verified end to end
 * (scripts/cms-verify.mjs) without a browser session.
 */
export async function POST(request: Request) {
  if (!validSeedToken(request.headers.get("x-seed-token"), process.env.SEED_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    head?: string;
    body?: string;
    footer?: string;
    headEnabled?: boolean;
    bodyEnabled?: boolean;
    footerEnabled?: boolean;
  };

  const payload = await getPayload({ config });
  const before = await payload.findGlobal({ slug: "code-snippets" });
  await payload.updateGlobal({ slug: "code-snippets", data: body });
  const saved = await payload.findGlobal({ slug: "code-snippets" });

  return NextResponse.json({
    ok: true,
    previous: {
      head: before.head ?? "",
      body: before.body ?? "",
      footer: before.footer ?? "",
      headEnabled: before.headEnabled,
      bodyEnabled: before.bodyEnabled,
      footerEnabled: before.footerEnabled,
    },
    saved: {
      head: saved.head ?? "",
      body: saved.body ?? "",
      footer: saved.footer ?? "",
      headEnabled: saved.headEnabled,
      bodyEnabled: saved.bodyEnabled,
      footerEnabled: saved.footerEnabled,
    },
  });
}
