import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";

export type CsvCell = string | number | null | undefined;

/** Serialise rows to RFC-4180 CSV text. */
export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const escape = (cell: CsvCell): string => {
    const text = cell == null ? "" : String(cell);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers, ...rows]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
}

/**
 * Prompt for a location with the native save dialog and write CSV text there.
 * Returns the chosen path, or null if the user cancelled.
 */
export async function saveCsv(
  defaultName: string,
  content: string,
): Promise<string | null> {
  const path = await save({
    defaultPath: defaultName,
    filters: [{ name: "CSV", extensions: ["csv"] }],
  });
  if (!path) return null;
  await writeTextFile(path, content);
  return path;
}
