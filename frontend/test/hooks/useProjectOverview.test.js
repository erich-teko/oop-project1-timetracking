import { afterEach, describe, expect, it, vi } from "vitest";
import useSWR from "swr";
import { useProjects } from "../../src/hooks/useProjects.js";
import { listProjects } from "../../src/api/projectApi.js";
import { listCustomers } from "../../src/api/customerApi.js";
import { useSession } from "../../src/hooks/useSession.js";

vi.mock("swr", () => ({ default: vi.fn() }));
vi.mock("../../src/api/projectApi.js", () => ({ listProjects: vi.fn() }));
vi.mock("../../src/api/customerApi.js", () => ({ listCustomers: vi.fn() }));
vi.mock("../../src/hooks/useSession.js", () => ({ useSession: vi.fn() }));
afterEach(() => vi.resetAllMocks());

describe("Projektübersicht laden", () => {
  it("AK-13.1: lädt Budgetwerte aus dem Backend und nach Änderungen erneut", async () => {
    const projects = [{ id: 1, actualMinutes: 1800, budgetPercent: 75, isOverBudget: false }];
    const customers = [{ id: 1, displayName: "Muster AG" }];
    const mutate = vi.fn().mockResolvedValue(undefined);
    useSession.mockReturnValue({ user: { id: 1 } });
    useSWR.mockReturnValue({ data: { projects, customers }, mutate, isLoading: false });
    listProjects.mockResolvedValue(projects);
    listCustomers.mockResolvedValue(customers);

    const result = useProjects();
    const [key, fetcher] = useSWR.mock.calls[0];
    expect(key).toEqual(["/projects", 1]);
    expect(await fetcher()).toEqual({ projects, customers });
    expect(result.projects).toBe(projects);
    await result.reload();
    expect(mutate).toHaveBeenCalledOnce();
  });

  it.each([{ id: 1 }, { id: 2 }, null])("NFR-06: begrenzt den Cache auf die Sitzung %o", (user) => {
    useSWR.mockReturnValue({ mutate: vi.fn() });
    useSession.mockReturnValue({ user });
    const result = useProjects();
    expect(useSWR.mock.lastCall[0]).toEqual(user ? ["/projects", user.id] : null);
    expect(result.projects).toEqual([]);
  });
});
