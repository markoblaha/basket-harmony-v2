import { describe, expect, it } from "vitest";
import { isAuthError } from "./errors";

describe("isAuthError", () => {
  it("rozpozná vypršanú alebo zrušenú reláciu", () => {
    expect(isAuthError({ code: "PGRST301", message: "JWT expired" })).toBe(true);
    expect(isAuthError({ code: "PGRST303", message: "JWT expired" })).toBe(true);
    expect(isAuthError({ message: "NOT_AUTHENTICATED" })).toBe(true);
    expect(isAuthError({ status: 401, message: "Unauthorized" })).toBe(true);
    expect(isAuthError({ message: "invalid JWT: token is expired" })).toBe(true);
  });
  it("iné chyby nie sú chybou prihlásenia", () => {
    expect(isAuthError(null)).toBe(false);
    expect(isAuthError(new Error("Failed to fetch"))).toBe(false);
    expect(isAuthError({ code: "42501", message: "permission denied for table x" })).toBe(false);
    expect(isAuthError({ message: "NOT_A_MEMBER" })).toBe(false);
  });
});
