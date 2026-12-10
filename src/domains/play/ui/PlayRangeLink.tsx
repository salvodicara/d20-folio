/**
 * A sense's or a speed's range in a list: plain text for a reader, a link for the
 * owner that opens its hand-set range field (#1608), as the classic sheet's ranges.
 */
export function RangeLink({
  name,
  shown,
  readonly,
  expanded,
  onClick,
}: {
  name: string;
  shown: string;
  readonly: boolean;
  /** Set when the field opens under the row; unset when it opens a dialog. */
  expanded?: boolean;
  onClick: () => void;
}) {
  if (readonly) return <>{shown}</>;
  return (
    <button
      type="button"
      className="f-link"
      aria-haspopup={expanded === undefined ? "dialog" : undefined}
      aria-expanded={expanded}
      aria-label={`${name}: ${shown}`}
      onClick={onClick}
    >
      {shown}
    </button>
  );
}
