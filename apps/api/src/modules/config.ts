const coreModules = ["people", "duty"] as const;
const optionalModules = ["counters", "interventions"] as const;

type OptionalModule = (typeof optionalModules)[number];

export function parseDisabledModules(
  rawValue = process.env.DISABLED_MODULES ?? "",
): OptionalModule[] {
  const disabledModules = new Set<OptionalModule>();

  for (const rawModule of rawValue.split(",")) {
    const moduleId = rawModule.trim().toLowerCase();
    if (!moduleId) {
      continue;
    }

    if (coreModules.some((coreModule) => coreModule === moduleId)) {
      throw new Error(
        `DISABLED_MODULES cannot disable core module "${moduleId}".`,
      );
    }

    const optionalModule = optionalModules.find(
      (candidate) => candidate === moduleId,
    );
    if (optionalModule) {
      disabledModules.add(optionalModule);
      continue;
    }

    throw new Error(
      `Unknown module "${moduleId}" in DISABLED_MODULES. Supported optional modules: ${optionalModules.join(", ")}.`,
    );
  }

  return [...disabledModules];
}
