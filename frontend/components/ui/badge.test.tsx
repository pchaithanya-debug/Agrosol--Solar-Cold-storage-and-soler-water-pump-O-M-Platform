import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "./badge";

describe("Badge", () => {
  it("renders its label", () => {
    render(<Badge tone="success">Operational</Badge>);
    expect(screen.getByText("Operational")).toBeInTheDocument();
  });

  it("applies the tone classes and optional dot", () => {
    const { container } = render(
      <Badge tone="danger" dot>
        Critical
      </Badge>,
    );
    const badge = container.firstElementChild as HTMLElement;
    expect(badge.className).toContain("bg-rose-50");
    expect(badge.querySelector("span")).not.toBeNull();
  });
});
