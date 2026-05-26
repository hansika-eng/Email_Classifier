const BASE_URL = "https://email-classifier-np0b.onrender.com";

export async function fetchEmails(category, sortBy = "priority") {
  const params = new URLSearchParams();
  if (category && category !== "all") params.append("category", category);
  if (sortBy) params.append("sort_by", sortBy);

  const res = await fetch(`${BASE_URL}/emails?${params.toString()}`);
  if (!res.ok) {
    throw new Error("Failed to fetch emails");
  }
  return res.json();
}

export async function ingestEmail(email) {
  const res = await fetch(`${BASE_URL}/emails/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(email),
  });

  if (!res.ok) {
    throw new Error("Failed to ingest email");
  }
  return res.json();
}
