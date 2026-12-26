import type { PromptTemplate } from "../ai.types";

/**
 * Centralized prompt template registry for future PREPORA AI modules.
 * Module-specific prompts (Interview Engine, Readiness Engine, Recruiter Simulator)
 * should be registered here during their respective implementation phases.
 */
const promptRegistry = new Map<string, PromptTemplate<Record<string, string | number>>>();

export function registerPrompt<TVariables extends Record<string, string | number>>(
  template: PromptTemplate<TVariables>
): void {
  promptRegistry.set(template.id, template as unknown as PromptTemplate<Record<string, string | number>>);
}

export function getPrompt(id: string): PromptTemplate<Record<string, string | number>> | undefined {
  return promptRegistry.get(id);
}

export function listRegisteredPrompts(): Array<{
  id: string;
  version: string;
  description: string;
}> {
  return Array.from(promptRegistry.values()).map(({ id, version, description }) => ({
    id,
    version,
    description,
  }));
}
