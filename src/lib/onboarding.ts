export type StarterChoice = "adding" | "added" | "started" | "dismissed" | "existing";

export function starterChoice(metadata: Record<string, unknown> | undefined): StarterChoice | null {
  const value = metadata?.["studypilot_starter_choice"];
  return value === "adding" ||
    value === "added" ||
    value === "started" ||
    value === "dismissed" ||
    value === "existing"
    ? value
    : null;
}

export function showStarterSuggestion(choice: StarterChoice | null, subjectCount: number): boolean {
  return choice === "adding" || (choice === null && subjectCount === 0);
}
