/**
 * A clause rule's own fields: the rule without its `op` and `target`. The row
 * builders (`rollRows`, `pushWeaponRow`) copy these into the readers' rows.
 */

/** Any clause rule: a record on a target, kept one per source. */
interface ClauseShape {
  op: "clause";
  target: string;
}

/** The clause's fields, without the rule's `op` and `target`. */
export type Fields<R extends ClauseShape> = Omit<R, "op" | "target">;

/** Copies the clause's fields, without the rule's `op` and `target`. */
export function fieldsOf<R extends ClauseShape>(rule: R): Fields<R> {
  const fields = { ...rule } as Record<string, unknown>;
  delete fields.op;
  delete fields.target;
  return fields as Fields<R>;
}
