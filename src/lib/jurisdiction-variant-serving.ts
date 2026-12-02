/** Public build: no reviewed state variants; every item is served and graded as authored. */
export type ServingJurisdiction = 'nsw' | 'wa';
export interface AppliedJurisdictionVariant { state: ServingJurisdiction; relation: 'agrees' | 'differs' }
export const JURISDICTION_VARIANT_PAYLOAD_KEY = 'jurisdictionVariant';
export function servingJurisdictionFor(_learner: { isGuest?: boolean; jurisdiction?: string | null; institution?: string | null; rotation?: string | null }): ServingJurisdiction | null {
  void _learner;
  return null;
}
export function applyCardRowVariant<T>(row: T, _state?: ServingJurisdiction | null): { row: T; applied: AppliedJurisdictionVariant | null } {
  void _state;
  return { row, applied: null };
}
export function applyQuestionRowVariant<T>(row: T, _state?: ServingJurisdiction | null): { row: T; applied: AppliedJurisdictionVariant | null } {
  void _state;
  return { row, applied: null };
}
export function hasDiffersJurisdictionVariant(_itemType: 'card' | 'question', _itemKey: string | null | undefined): boolean {
  void _itemType; void _itemKey;
  return false;
}
export function appliedJurisdictionFromPayload(_payload: unknown): ServingJurisdiction | null {
  void _payload;
  return null;
}
