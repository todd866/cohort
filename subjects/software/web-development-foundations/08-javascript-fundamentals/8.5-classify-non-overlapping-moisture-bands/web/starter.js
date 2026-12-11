// Classify a sensor reading into the three named moisture bands.
function band(value) {
  // Write your expression or algorithm here.
}

// The button sends the current input to the function and displays its return value.
document.querySelector("#run").addEventListener("click", () => {
  const raw = document.querySelector("#value").value;
  document.querySelector("#result").textContent = band(Number(raw)) ?? "";
});
