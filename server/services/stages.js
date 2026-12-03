// Builds the stage for each main question.
// Example: 3 questions -> Introduction, Technical, Behavioral
//          5 questions -> Introduction, Technical x3, Behavioral
export function buildStages(total) {
  const stages = ["Introduction"];
  const rest = Math.max(0, total - 1);
  const behavioral = rest <= 1 ? 0 : Math.max(1, Math.floor(rest / 3));
  const technical = rest - behavioral;
  for (let i = 0; i < technical; i++) stages.push("Technical");
  for (let i = 0; i < behavioral; i++) stages.push("Behavioral");
  return stages;
}