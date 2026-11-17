const form = document.querySelector("#contract-form");
const message = document.querySelector("#message");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = form.dataset.id;
  const method = id ? "PUT" : "POST";
  const url = id ? `/api/contracts/${id}` : "/api/contracts";

  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.fromEntries(new FormData(form))),
  });
  const data = await response.json();

  form.querySelectorAll(".field-error").forEach((el) => {
    el.textContent = data.fields?.[el.dataset.for] ?? "";
  });

  if (!response.ok) {
    message.hidden = false;
    message.textContent = data.error;
    return;
  }
  location.href = "/contracts";
});
