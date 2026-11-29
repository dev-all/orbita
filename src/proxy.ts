import { clerkMiddleware } from "@clerk/nextjs/server";
import {
  NextResponse,
  type NextRequest,
  type NextFetchEvent,
} from "next/server";
import { authConfigured } from "@/lib/admin-policy";
const clerk = clerkMiddleware();
export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!authConfigured()) return NextResponse.next();
  return clerk(request, event);
}
// Clerk auto-proxies its browser assets and API on Vercel production domains.
export const config = { matcher: ["/admin/:path*", "/__clerk/:path*"] };
