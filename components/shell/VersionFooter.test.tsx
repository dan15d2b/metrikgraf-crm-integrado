import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: apiMock.get },
}));

vi.mock("@/components/shell/WorkspaceTabsProvider", () => ({
  useWorkspaceTabs: () => null,
}));

import { VersionFooter } from "./VersionFooter";

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("VersionFooter — exibe versão real instalada e aviso de atualização somente quando disponível", () => {
  it("mostra a versão instalada com SHA e o link de atualização quando update_available é true", async () => {
    apiMock.get.mockResolvedValue({
      data: {
        current_version: "1.2.0",
        current_sha: "ab41449",
        latest_sha: "041264a",
        update_available: true,
        can_manage: true,
      },
    });

    renderWithQuery(<VersionFooter collapsed={false} />);

    expect(await screen.findByText(/v1\.2\.0 · ab41449/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Atualizar · 041264a/ })).toBeTruthy();
  });

  it("mostra apenas a versão instalada e oculta o botão Atualizar quando já está atualizado", async () => {
    apiMock.get.mockResolvedValue({
      data: {
        current_version: "1.2.0",
        current_sha: "041264a",
        latest_sha: "041264a",
        update_available: false,
        can_manage: true,
      },
    });

    renderWithQuery(<VersionFooter collapsed={false} />);

    expect(await screen.findByText(/v1\.2\.0 · 041264a/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Atualizar/ })).toBeNull();
  });
});
