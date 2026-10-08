import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  write: vi.fn(),
  read: vi.fn(),
  error: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => {
        const result = mocks.read();
        return Object.assign(Promise.resolve(result), {
          order: () => Promise.resolve(result),
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        });
      },
      upsert: () => mocks.write(),
    }),
  },
}));

import { clearData, loadData, setState } from "@/lib/store";

beforeEach(async () => {
  clearData();
  mocks.read.mockReturnValue({ data: [], error: null });
  mocks.write.mockReset();
  mocks.error.mockClear();
  await loadData();
});

describe("cloud persistence", () => {
  it("does not report success when saving the reminder fails", async () => {
    mocks.write.mockResolvedValue({ error: { message: "offline" } });
    expect(await setState(s => ({ ...s, template: "Novo lembrete" }))).toBe(false);
    expect(mocks.error).toHaveBeenCalledOnce();
  });

  it("does not restore a signed-out session after a pending save fails", async () => {
    let finish: ((value: { error: { message: string } }) => void) | undefined;
    mocks.write.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const task = setState(s => ({ ...s, template: "Novo lembrete" }));
    await vi.waitFor(() => expect(mocks.write).toHaveBeenCalledOnce());
    clearData();
    mocks.read.mockClear();
    if (!finish) throw new Error("Save did not start");
    finish({ error: { message: "offline" } });
    expect(await task).toBe(false);
    expect(mocks.read).not.toHaveBeenCalled();
    expect(mocks.error).not.toHaveBeenCalled();
  });
});