import "server-only";
import fs from "fs";
import path from "path";
import { SEED_VERSION, createSeed } from "./seed";
import type { AppState } from "./types";

const filePath = path.join(process.cwd(), ".data", "state.json");

let queue: Promise<unknown> = Promise.resolve();

function ensure(): AppState {
  if (fs.existsSync(filePath)) {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as AppState;
    if (parsed.policy?.seedVersion === SEED_VERSION) return parsed;
  }
  const state = createSeed(new Date());
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state));
  return state;
}

function write(state: AppState) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state));
}

export function readState(): AppState {
  return ensure();
}

export function updateState<T>(mutator: (state: AppState) => T): Promise<T> {
  const run = queue.then(() => {
    const state = ensure();
    const value = mutator(state);
    write(state);
    return value;
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function resetState(): Promise<AppState> {
  return updateState((state) => {
    const next = createSeed(new Date());
    for (const key of Object.keys(state)) delete state[key as keyof AppState];
    Object.assign(state, next);
    return state;
  });
}
