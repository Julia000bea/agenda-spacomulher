import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasRecoveryIntent, recordRecoveryEvent } from "@/lib/password-recovery";

const auth = vi.hoisted(() => ({
  getUser: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  verifyOtp: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  ...auth,
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
} } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  Link: ({ children }: { children: React.ReactNode }) => <a href="/auth">{children}</a>,
}));
import { ResetPasswordPage } from "@/routes/reset-password";

beforeEach(() => {
  vi.clearAllMocks();
  recordRecoveryEvent("SIGNED_OUT");
  window.history.replaceState(null, "", "/reset-password");
});
afterEach(cleanup);

describe("password recovery", () => {
  it("rejects reset without a recovery session", async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    render(<ResetPasswordPage />);
    await screen.findByRole("alert");
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Nova senha")).toBeNull();
  });

  it("accepts recovery captured before the reset page mounts and clears it on sign-out", async () => {
    recordRecoveryEvent("PASSWORD_RECOVERY");
    auth.getUser.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockImplementation(async () => { recordRecoveryEvent("SIGNED_OUT"); return { error: null }; });
    render(<ResetPasswordPage />);
    fireEvent.change(await screen.findByLabelText("Nova senha"), { target: { value: "New-password-123" } });
    fireEvent.change(screen.getByLabelText("Confirmar nova senha"), { target: { value: "New-password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ password: "New-password-123" }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" }));
    expect(hasRecoveryIntent()).toBe(false);
  });
});