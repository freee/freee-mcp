const UNSET_LABEL = '(未設定)';

/**
 * Returns the company name for display, normalizing missing or whitespace-only
 * values to the unified UNSET_LABEL. Does not fall back to other fields —
 * `name` and `display_name` are distinct in the freee API.
 */
export function formatCompanyName(name: string | null | undefined): string {
  const value = name?.trim();
  return value ? value : UNSET_LABEL;
}

/**
 * Formats a company as `name (idLabel) [display_name: ...]` for the current-company tools.
 *
 * When the official name is missing, shows only the display name, the same way
 * freee_list_companies shows companies from the freee account API (which has no official name).
 * The stored company info cannot tell "not set" from "not fetched", so a missing name is not
 * labelled as unset.
 */
export function formatCompanyLabel(
  name: string | null | undefined,
  displayName: string | null | undefined,
  idLabel: string,
): string {
  if (!name?.trim()) {
    return `${formatCompanyName(displayName)} (${idLabel})`;
  }
  return `${formatCompanyName(name)} (${idLabel}) [display_name: ${formatCompanyName(displayName)}]`;
}
