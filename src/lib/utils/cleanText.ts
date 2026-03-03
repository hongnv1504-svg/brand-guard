/**
 * Cleans raw text extracted from a PDF.
 * - Removes excessive blank lines (max 2 consecutive)
 * - Normalises whitespace within lines
 * - Strips standalone page numbers
 * - Preserves paragraph and bullet-list structure
 */
export function cleanText(raw: string): string {
  let text = raw;

  // 1. Normalise Windows line endings
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  // 2. Strip standalone page numbers
  //    Matches a line that contains only a number (optionally preceded by
  //    "Page" / "PAGE" and a space), e.g. "42", "Page 42", "PAGE 42"
  text = text.replace(/^[ \t]*(?:page\s+)?\d+[ \t]*$/gim, "");

  // 3. Normalise spacing within each line (collapse multiple spaces/tabs)
  //    but keep leading whitespace so indented bullets stay indented.
  text = text
    .split("\n")
    .map((line) => {
      const leading = line.match(/^(\s*)/)?.[1] ?? "";
      const trimmed = line.trimStart().replace(/[ \t]+/g, " ");
      return leading + trimmed;
    })
    .join("\n");

  // 4. Collapse runs of more than 2 consecutive blank lines down to 2
  text = text.replace(/\n{3,}/g, "\n\n");

  // 5. Trim leading / trailing whitespace from the whole document
  text = text.trim();

  return text;
}
