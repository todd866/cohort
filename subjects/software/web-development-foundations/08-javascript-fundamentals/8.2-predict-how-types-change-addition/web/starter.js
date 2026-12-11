// This supplied demonstration compares two operations on the same input.
document.querySelector("#run").addEventListener("click", () => {
  const raw = document.querySelector("#value").value;
  const joined = raw + 2;
  const total = Number(raw) + 2;
  document.querySelector("#result").textContent = "Text: " + joined + " | Number: " + total;
});
