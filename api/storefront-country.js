export function GET(request) {
  const country = request.headers.get("x-vercel-ip-country");
  const currency = country && /^[A-Z]{2}$/.test(country) && country !== "XX"
    ? (country === "IN" ? "INR" : "USD")
    : null;
  return Response.json({ currency }, { headers: { "Cache-Control": "private, no-store" } });
}
