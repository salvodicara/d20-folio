/** Whether Gruppo's party panel gets the own-character control as its footer: the DM's
 *  own character, or a player's once attached (a player with none attaches from their
 *  own row), and only between fights (mid-fight it renders nothing, and an empty footer
 *  is a stray box). */
export function dmpcFootShown({
  isDm,
  hasCharacter,
  inFight,
}: {
  isDm: boolean;
  hasCharacter: boolean;
  inFight: boolean;
}) {
  return (isDm || hasCharacter) && !inFight;
}
