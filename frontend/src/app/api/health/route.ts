export function GET() {
  return Response.json({ status: "ok", ...(process.env.E2E_RUN_ID ? { test_run: process.env.E2E_RUN_ID } : {}) });
}
