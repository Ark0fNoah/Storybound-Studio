// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { App } from "../src/App";
import { groups } from "../src/core/navigation";

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/");
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

//───────────────────────────────────────
// Function/feature: Exercise sidebar routes, search, preview and empty mode
//───────────────────────────────────────
it("opens every development screen and updates active navigation", async () => {
  render(<App />);
  const nav = within(
    screen.getByRole("navigation", { name: "Workspace navigation" }),
  );
  for (const [, pages] of groups) {
    for (const [page] of pages) {
      fireEvent.click(nav.getByRole("button", { name: page }));
      expect(
        nav.getByRole("button", { name: page }).getAttribute("aria-current"),
      ).toBe("page");
      expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    }
  }
});

it("searches and queues a read-only review from the asset browser", async () => {
  render(<App />);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Global asset search" }),
    { target: { value: "Adrian-Happy.webp" } },
  );
  expect(await screen.findByText("1 results")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Select Adrian-Happy.webp" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Queue review (1)" }));
  fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
  expect(screen.getByRole("heading", { name: "Dry-run preview" })).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "Apply changes" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});

it("keeps real workspace data empty when fixtures are disabled", async () => {
  render(<App />);
  const nav = within(
    screen.getByRole("navigation", { name: "Workspace navigation" }),
  );
  fireEvent.click(nav.getByRole("button", { name: "Settings" }));
  fireEvent.click(
    await screen.findByRole("checkbox", {
      name: "Use labelled development fixtures",
    }),
  );
  fireEvent.click(nav.getByRole("button", { name: "All assets" }));
  expect(screen.queryByText("Adrian-Happy.webp")).toBe(null);
  expect(screen.getByText("No matching assets.")).toBeTruthy();
  expect(localStorage.getItem("storybound.demo")).toBe("false");
});
