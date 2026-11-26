/** Shared UI/server rules. These checks complement, never replace, database authorization. */
export type SocialRole = "individual" | "business" | "admin";
export type ReactionKind = "like" | "save" | "interest";
export const COMMENT_MIN_LENGTH = 3;
export const COMMENT_MAX_LENGTH = 2000;
export const COMMENT_PER_MINUTE = 5;

export function canComment(role: SocialRole | null): boolean {
  return role === "individual" || role === "business";
}

export function canReact(role: SocialRole | null, isOwner: boolean): boolean {
  return canComment(role) && !isOwner;
}

export function cleanComment(value: string): string | null {
  const body = value.trim();
  if (body.length < COMMENT_MIN_LENGTH || body.length > COMMENT_MAX_LENGTH) return null;
  // Disallow null bytes and other ASCII controls except newlines and tabs.
  for (const char of body) {
    const code = char.charCodeAt(0);
    if ((code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127) return null;
  }
  return body;
}
