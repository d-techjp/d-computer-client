import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { z } from "zod";

/**
 * Compares a zod schema with a component of the backend's OpenAPI document.
 *
 * Only names are compared: property keys, required keys and enum values. The generated
 * document is loose about types (a nullable string is declared as `object`), so comparing
 * types would report noise instead of drift.
 */

/**
 * The copy this repo tests against. Refresh it with `npm run sync:openapi`. It sits here and
 * not in `openapi/` because that folder is gitignored, and CI needs the file.
 */
export const SNAPSHOT_PATH = fileURLToPath(new URL("./openapi.client.json", import.meta.url));
/** The backend's own copy, present only when both repos are checked out side by side. */
export const BACKEND_PATH = fileURLToPath(
  new URL("../../../d-computer-service/openapi/openapi.client.json", import.meta.url),
);

type Node = {
  $ref?: string;
  allOf?: Node[];
  anyOf?: Node[];
  type?: string | string[];
  enum?: unknown[];
  properties?: Record<string, Node>;
  required?: string[];
  items?: Node;
};

type Document = { components: { schemas: Record<string, Node> } };

let cached: Document | null = null;

function document(): Document {
  cached ??= JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")) as Document;
  return cached;
}

export function backendCopyExists(): boolean {
  return existsSync(BACKEND_PATH);
}

/** Follows `$ref`, a single-entry `allOf`, and the non-null branch of a nullable `anyOf`. */
function resolve(node: Node | undefined): Node {
  if (!node) return {};
  if (node.$ref) {
    const name = node.$ref.split("/").pop() ?? "";
    const target = document().components.schemas[name];
    if (!target) throw new Error(`OpenAPI component "${name}" does not exist`);
    return resolve(target);
  }
  if (node.allOf?.length === 1) return resolve(node.allOf[0]);
  const branches = node.anyOf?.filter((branch) => branch.type !== "null");
  if (branches?.length === 1) return resolve(branches[0]);
  return node;
}

function component(name: string): Node {
  return resolve({ $ref: `#/components/schemas/${name}` });
}

/** The schema as the caller must supply it: a field with a default is not required. */
function zodNode(schema: z.ZodType): Node {
  return z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Node;
}

function enumProblems(path: string, mine: Node, theirs: Node, direction: Direction): string[] {
  if (!mine.enum || !theirs.enum) return [];
  const [from, to, verb] =
    direction === "response"
      ? [theirs.enum, mine.enum, "the backend may send"]
      : [mine.enum, theirs.enum, "the client may send"];
  return from
    .filter((value) => !to.includes(value))
    .map((value) => `${path}: ${verb} "${String(value)}", which the other side rejects`);
}

type Direction = "request" | "response";

function compare(path: string, mineRaw: Node, theirsRaw: Node, direction: Direction): string[] {
  const mine = resolve(mineRaw);
  const theirs = resolve(theirsRaw);
  const problems = enumProblems(path, mine, theirs, direction);

  if (mine.items && theirs.items) {
    problems.push(...compare(`${path}[]`, mine.items, theirs.items, direction));
  }
  // An untyped backend object (`type: object` with no properties) cannot be compared.
  if (!mine.properties || !theirs.properties) return problems;

  const mineKeys = Object.keys(mine.properties);
  const theirKeys = Object.keys(theirs.properties);

  if (direction === "response") {
    for (const key of mine.required ?? []) {
      if (!theirKeys.includes(key)) {
        problems.push(`${path}.${key}: the client requires it, the backend does not return it`);
      }
    }
  } else {
    // The backend's ValidationPipe rejects unknown fields with a 400.
    for (const key of mineKeys) {
      if (!theirKeys.includes(key)) {
        problems.push(`${path}.${key}: the client sends it, the backend does not accept it`);
      }
    }
    for (const key of theirs.required ?? []) {
      if (!mineKeys.includes(key)) {
        problems.push(`${path}.${key}: the backend requires it, the client never sends it`);
      }
    }
  }

  for (const key of mineKeys.filter((candidate) => theirKeys.includes(candidate))) {
    problems.push(
      ...compare(`${path}.${key}`, mine.properties[key], theirs.properties[key], direction),
    );
  }
  return problems;
}

/** Problems that would make the client fail to read what `componentName` describes. */
export function responseDrift(schema: z.ZodType, componentName: string): string[] {
  return compare(componentName, zodNode(schema), component(componentName), "response");
}

/** Problems that would make the backend reject a body the client considers valid. */
export function requestDrift(schema: z.ZodType, componentName: string): string[] {
  return compare(componentName, zodNode(schema), component(componentName), "request");
}
