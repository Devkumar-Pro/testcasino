import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BannerCarousel, type HomeBanner } from "@/components/banners/BannerCarousel";

beforeAll(() => {
  // jsdom has no matchMedia.
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
});

const banner = (n: number, extra: Partial<HomeBanner> = {}): HomeBanner => ({
  id: `b${n}`,
  title: `Banner ${n}`,
  description: null,
  ctaLabel: null,
  ctaUrl: null,
  desktopImageUrl: `/api/banners/images/d${n}`,
  mobileImageUrl: `/api/banners/images/m${n}`,
  ...extra,
});

describe("BannerCarousel", () => {
  it("renders nothing without banners", () => {
    const { container } = render(<BannerCarousel banners={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("uses the mobile image by default and the desktop image from 768px", () => {
    const { container } = render(<BannerCarousel banners={[banner(1)]} />);
    expect(container.querySelector("source")).toHaveAttribute("media", "(min-width: 768px)");
    expect(container.querySelector("source")).toHaveAttribute("srcset", "/api/banners/images/d1");
    expect(container.querySelector("img")).toHaveAttribute("src", "/api/banners/images/m1");
    expect(screen.queryByRole("button", { name: "Next banner" })).not.toBeInTheDocument();
  });

  it("opens external links in a new tab without an opener", () => {
    render(<BannerCarousel banners={[banner(1, { ctaLabel: "Promo", ctaUrl: "https://example.com" })]} />);
    const link = screen.getByRole("link", { name: /Promo/ });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("navigates between slides with the controls", async () => {
    const user = userEvent.setup();
    render(<BannerCarousel banners={[banner(1), banner(2)]} />);
    expect(screen.getByRole("heading", { name: "Banner 1" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Next banner" }));
    expect(screen.getByRole("button", { name: "Show banner 2 of 2" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("heading", { name: "Banner 2" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Banner 1" })).not.toBeInTheDocument(); // aria-hidden

    await user.click(screen.getByRole("button", { name: "Pause banners" }));
    expect(screen.getByRole("button", { name: "Play banners" })).toBeInTheDocument();
  });
});
