// Liveness check for the Docker healthcheck and the pipeline's smoke test.
export function GET() {
  return new Response("ok\n", { headers: { "Content-Type": "text/plain" } });
}
