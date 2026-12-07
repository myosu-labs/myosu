import { asOfCopy } from "./asOf";
import { css, px } from "./theme";
import { T } from "./ui";

export function AsOfDateLabel({
  date,
  publishedAsOf,
  align = "end",
}: {
  date: string | null | undefined;
  publishedAsOf?: string | null;
  align?: "start" | "end";
}) {
  if (!date) return null;
  const copy = asOfCopy(date, publishedAsOf);
  if (!copy) return null;
  return (
    <T
      accessibilityLabel={copy.accessibilityLabel}
      size={px("--font-size-body-sm")}
      weight={500}
      color={css["--text-secondary"]}
      style={{ flexShrink: 0, textAlign: align === "start" ? "left" : "right" }}
    >
      {copy.text}
    </T>
  );
}
