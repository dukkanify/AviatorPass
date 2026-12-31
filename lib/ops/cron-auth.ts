/**
 * Cron authorization for AviatorPass.
 * Vercel injects `x-vercel-cron` on its own scheduler calls.
 * A public Node host must not trust that header from the internet.
 */

export function isCronAuthorized(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const secret = env.CRON_SECRET?.trim();
  const header = request.headers.get("authorization") || "";
  if (secret && header === `Bearer ${secret}`) return true;

  const onVercel =
    Boolean(env.VERCEL) || env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview";
  if (onVercel && request.headers.get("x-vercel-cron")) return true;
  return false;
}
