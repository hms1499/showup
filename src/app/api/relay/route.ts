import { checkSubmission, createLimiter, errorCode, RelayRejected, submit } from "@/lib/server/relay";

const MAX_BODY_BYTES = 64 * 1024;
const limits = { door: createLimiter(300), general: createLimiter(60) };

/** Pay the network fee for one of our own calls. The passkey SDK posts here too. */
export async function POST(request: Request): Promise<Response> {
  try {
    const { func, auth, group } = checkSubmission(await readBody(request));
    if (!limits[group](clientAddress(request))) {
      throw new RelayRejected("Too many requests, try again in a minute", 429, "RATE_LIMITED");
    }
    const { transactionId, hash, status } = await submit(func, auth);
    return Response.json({ success: true, data: { transactionId, hash, status } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not submit";
    const code = errorCode(error);
    // Never log the request: it holds signatures.
    if (!(error instanceof RelayRejected)) console.error("relay:", code, message);
    return Response.json(
      { success: false, error: message, data: { code } },
      { status: error instanceof RelayRejected ? error.status : 502 },
    );
  }
}

async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new RelayRejected("Request is too large", 413, "BAD_REQUEST");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new RelayRejected("Request is not valid JSON", 400, "BAD_REQUEST");
  }
}

function clientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
