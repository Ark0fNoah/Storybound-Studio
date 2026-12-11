export type Status =
  | "Pending"
  | "Requires review"
  | "Validated"
  | "Blocked"
  | "Applied"
  | "Failed"
  | "Rolled back";
export interface Plan {
  id: string;
  label: string;
  source: string;
  destination?: string;
  fingerprint?: string;
  status: Status;
}

//───────────────────────────────────────
// Function/feature: Preview selected changes and flag overlapping paths
//───────────────────────────────────────
export function previewPlans(plans: Plan[]) {
  const owners = new Map<string, Set<string>>();
  const normalize = (path: string) =>
    path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase();
  for (const plan of plans) {
    for (const path of [plan.source, plan.destination].filter(
      (path): path is string => !!path,
    )) {
      const key = normalize(path);
      const ids = owners.get(key) ?? new Set<string>();
      ids.add(plan.id);
      owners.set(key, ids);
    }
  }
  return plans.map((plan) => {
    const paths = [plan.source, plan.destination]
      .filter((path): path is string => !!path)
      .map(normalize);
    const conflict =
      new Set(paths).size !== paths.length ||
      paths.some((path) =>
        [...owners].some(
          ([other, ids]) =>
            [...ids].some((id) => id !== plan.id) &&
            (path === other ||
              path.startsWith(other + "/") ||
              other.startsWith(path + "/")),
        ),
      );
    return {
      ...plan,
      conflict,
      status: (conflict ? "Blocked" : "Requires review") as Status,
    };
  });
}
