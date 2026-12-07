// Turns a script's `syntax` help text into form fields, and merges the filled
// values back into the argument / environment variable lists.
//
// Recognised format:
//   free text lines
//   【引數欄】…                       section header: argument lines follow
//   -Name [example]　description      U+3000 (or 2+ spaces) before description
//   【下方「環境變數」欄】…           section header: env var lines follow
//   NAME=<example>　description
// Without section headers, every line must be "-Name  description".
// Anything else yields null so the dialog stays as it was.

export type ParamKind = "switch" | "select" | "text";

export interface ParamField {
  target: "args" | "env";
  name: string;
  kind: ParamKind;
  options: string[];
  placeholder: string;
  quote: boolean; // the example was quoted, so always quote the value
  description: string;
  required: boolean;
  // switches that lift the requirement; "*" means any switch of the form
  waivedBy: string[];
}

export interface ParsedSyntax {
  notes: string[];
  fields: ParamField[];
}

export type ParamValues = Record<string, string | boolean | null | undefined>;

const ARGS_HEADER = /^【引數欄】/;
const ENV_HEADER = /^【下方「環境變數」欄】/;
const SEPARATOR = /　| {2,}/;
const ARG_HEAD = /^(-[A-Za-z]\w*(?:、-[A-Za-z]\w*)*)(?: (.+))?$/;
const ENV_HEAD = /^([A-Z][A-Z0-9_]*)=(.*)$/;
const CJK = /[㐀-鿿]/;

export function fieldKey(field: Pick<ParamField, "target" | "name">) {
  return `${field.target}:${field.name.toLowerCase()}`;
}

function splitLine(line: string) {
  const sep = SEPARATOR.exec(line);
  if (!sep) return { head: line.trim(), description: "", separated: false };
  return {
    head: line.slice(0, sep.index).trim(),
    description: line.slice(sep.index + sep[0].length).trim(),
    separated: true,
  };
}

function requirement(description: string) {
  const required = description.includes("★必填");
  let waivedBy: string[] = [];
  const waiver = /★必填（([^）]*不用[^）]*)）/.exec(description);
  if (waiver) {
    waivedBy = waiver[1].match(/-[A-Za-z]\w*/g) ?? [];
    if (waivedBy.length === 0 && waiver[1].includes("開關")) waivedBy = ["*"];
  }
  return { required, waivedBy };
}

function valueShape(example: string | undefined) {
  const shape = {
    kind: "text" as ParamKind,
    options: [] as string[],
    placeholder: "",
    quote: false,
  };
  if (!example) return { ...shape, kind: "switch" as ParamKind };
  const quoted = /^"(.*)"$/.exec(example);
  if (quoted) return { ...shape, placeholder: quoted[1], quote: true };
  if (/^[\w-]+(\|[\w-]+)+$/.test(example)) {
    return {
      ...shape,
      kind: "select" as ParamKind,
      options: example.split("|"),
    };
  }
  return { ...shape, placeholder: example };
}

function parseArgLine(line: string): ParamField[] {
  const { head, description } = splitLine(line);
  const match = ARG_HEAD.exec(head);
  if (!match) return [];
  const shape = valueShape(match[2]?.trim());
  return match[1].split("、").map((name) => ({
    target: "args",
    name,
    ...shape,
    description,
    ...requirement(description),
  }));
}

function parseEnvLine(line: string): ParamField[] {
  const { head, description } = splitLine(line);
  const match = ENV_HEAD.exec(head);
  if (!match) return [];
  return [
    {
      target: "env",
      name: match[1],
      kind: "text",
      options: [],
      placeholder: match[2],
      quote: false,
      description,
      ...requirement(description),
    },
  ];
}

export function parseScriptSyntax(
  syntax: string | null | undefined,
): ParsedSyntax | null {
  if (!syntax) return null;
  const lines = syntax
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const hasSections = lines.some(
    (l) => ARGS_HEADER.test(l) || ENV_HEADER.test(l),
  );

  const notes: string[] = [];
  const fields: ParamField[] = [];
  const seen = new Set<string>();
  const add = (parsed: ParamField[]) => {
    for (const field of parsed) {
      if (seen.has(fieldKey(field))) continue;
      seen.add(fieldKey(field));
      fields.push(field);
    }
  };

  if (hasSections) {
    let section: "args" | "env" | null = null;
    for (const line of lines) {
      if (ARGS_HEADER.test(line)) section = "args";
      else if (ENV_HEADER.test(line)) section = "env";
      else {
        const parsed =
          section === "args"
            ? parseArgLine(line)
            : section === "env"
              ? parseEnvLine(line)
              : [];
        if (parsed.length) add(parsed);
        else notes.push(line);
      }
    }
  } else {
    // headerless short form: strict, so third-party help text is left alone
    for (const line of lines) {
      const { separated, description } = splitLine(line);
      const parsed = parseArgLine(line);
      if (!separated || !CJK.test(description) || !parsed.length) return null;
      add(parsed);
    }
  }

  return fields.length ? { notes, fields } : null;
}

// PowerShell receives script arguments with -Command semantics, so anything
// outside this set must be single-quoted. Unquoted commas make an array.
const SAFE_VALUE = /^[A-Za-z0-9_.\\:,-]+$/;
// PowerShell treats typographic single quotes as quote characters too
const SINGLE_QUOTES = /['‘’‚‛]/g;

export function formatArgValue(value: string, forceQuote: boolean): string {
  let v = value.trim();
  if (!forceQuote) {
    // "a, b" typed by hand is still meant as a list
    const list = v
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .join(",");
    if (v.includes(",") && SAFE_VALUE.test(list)) v = list;
    if (SAFE_VALUE.test(v) && !v.startsWith("-")) return v;
  }
  return `'${v.replace(SINGLE_QUOTES, "$&$&")}'`;
}

function argName(item: string) {
  return /^\s*(-[A-Za-z]\w*)/.exec(item)?.[1].toLowerCase() ?? null;
}

function envName(item: string) {
  return item.split("=")[0].trim().toLowerCase();
}

export function isFilled(field: ParamField, values: ParamValues) {
  const value = values[fieldKey(field)];
  if (field.kind === "switch") return value === true;
  if (typeof value !== "string") return false;
  // env values are sent as typed
  return field.target === "env" ? value !== "" : value.trim() !== "";
}

// Is the field required right now, and not already given in the manual list?
export function isMissingRequirement(
  field: ParamField,
  fields: ParamField[],
  values: ParamValues,
  manualArgs: string[],
  manualEnv: string[],
) {
  if (!field.required) return false;

  const manualNames = new Set(manualArgs.map(argName));
  const switchOn = (f: ParamField) =>
    isFilled(f, values) || manualNames.has(f.name.toLowerCase());
  const waived = field.waivedBy.some((waiver) =>
    waiver === "*"
      ? fields.some((f) => f.kind === "switch" && switchOn(f))
      : manualNames.has(waiver.toLowerCase()) ||
        fields.some(
          (f) => f.name.toLowerCase() === waiver.toLowerCase() && switchOn(f),
        ),
  );
  if (waived) return false;

  const name = field.name.toLowerCase();
  return field.target === "env"
    ? !manualEnv.some((item) => envName(item) === name)
    : !manualNames.has(name);
}

// Manual (and script default) entries are kept; a filled form field replaces
// only the entries with the same name.
export function mergeParams(
  fields: ParamField[],
  values: ParamValues,
  manualArgs: string[],
  manualEnv: string[],
) {
  const filled = fields.filter((f) => isFilled(f, values));
  const argFields = new Map(
    filled
      .filter((f) => f.target === "args")
      .map((f) => [f.name.toLowerCase(), f]),
  );
  const envFields = filled.filter((f) => f.target === "env");
  const envNames = new Set(envFields.map((f) => f.name.toLowerCase()));

  const args: string[] = [];
  for (let i = 0; i < manualArgs.length; i++) {
    const item = manualArgs[i];
    const field = argFields.get(argName(item) ?? "");
    if (!field) {
      args.push(item);
      continue;
    }
    // "-Name" and its value stored as two separate entries
    const bare = item.trim().toLowerCase() === field.name.toLowerCase();
    const next = manualArgs[i + 1];
    if (bare && field.kind !== "switch" && next && !argName(next)) i++;
  }
  for (const field of argFields.values()) {
    args.push(
      field.kind === "switch"
        ? field.name
        : `${field.name} ${formatArgValue(
            values[fieldKey(field)] as string,
            field.quote,
          )}`,
    );
  }

  const env_vars = [
    ...manualEnv.filter((item) => !envNames.has(envName(item))),
    ...envFields.map((f) => `${f.name}=${values[fieldKey(f)]}`),
  ];

  return { args, env_vars };
}
