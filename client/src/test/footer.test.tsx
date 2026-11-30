import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SiteFooter } from "@/components/SiteFooter";

describe("SiteFooter", () => {
  it("links every legal page and credits Astraalis AI", () => {
    render(
      <MemoryRouter>
        <SiteFooter />
      </MemoryRouter>
    );
    const expected: Record<string, string> = {
      "Privacy Policy": "/privacy",
      "Terms of Use": "/terms",
      "Data Protection": "/data-protection",
      "Cookies & Storage": "/cookies",
      Accessibility: "/accessibility",
    };
    for (const [label, href] of Object.entries(expected)) {
      expect(screen.getByRole("link", { name: label }).getAttribute("href")).toBe(href);
    }
    expect(screen.getByRole("link", { name: /developed by astraalis ai/i }).getAttribute("href")).toBe("/developed-by");
  });
});
