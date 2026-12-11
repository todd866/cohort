// Return how many supplied numeric readings are at least 20.
function countWarm(readings) {
  // Implement the count.
}

document.querySelector("#run").addEventListener("click", () => {
  const raw = document.querySelector("#value").value.trim();
  const readings = raw === "" ? [] : raw.split(",").map(Number);
  document.querySelector("#result").textContent = countWarm(readings) ?? "";
});
