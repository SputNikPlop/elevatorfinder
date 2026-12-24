// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import SuggestionInput from "./SuggestionInput.jsx";
import { findSuggestions } from "./api/routeApi.js";

vi.mock("./api/routeApi.js", () => ({
  findSuggestions: vi.fn(),
}));

vi.mock("./i18n/LanguageProvider.jsx", () => ({
  useLanguage: () => ({
    language: "en",
    t: (key, params) =>
      params?.count !== undefined ? `${key}:${params.count}` : key,
  }),
}));

vi.mock("./i18n/messages.js", () => ({
  suggestionName: (item, lang) =>
    lang === "en" && item.englishName ? item.englishName : item.name,
}));

const MOCK_ITEMS = [
  { id: "1", name: "서울역", englishName: "Seoul Station", detail: "Yongsan-gu" },
  { id: "2", name: "강남역", englishName: "Gangnam Station", detail: "Gangnam-gu" },
  { id: "3", name: "인천공항", englishName: "Incheon Airport", type: "tollgate" },
];

describe("SuggestionInput", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function renderInput(props = {}) {
    const defaultProps = {
      id: "origin",
      value: "",
      onChange: vi.fn(),
      onSelect: vi.fn(),
      enabled: true,
      placeholder: "Enter place",
    };
    return render(<SuggestionInput {...defaultProps} {...props} />);
  }

  it("tracks aria-expanded across closed, loading, populated, and dismissed states", async () => {
    let resolveFetch;
    findSuggestions.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );

    renderInput({ value: "Se" });
    const input = screen.getByRole("combobox");

    expect(input).toHaveAttribute("aria-expanded", "false");

    fireEvent.focus(input);
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("status")).toHaveTextContent("suggestions.loading:0");

    await act(async () => {
      resolveFetch(MOCK_ITEMS);
    });
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps aria-expanded false when query is too short or disabled", async () => {
    findSuggestions.mockResolvedValue(MOCK_ITEMS);
    const { rerender } = renderInput({ value: "S", enabled: true });

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(findSuggestions).not.toHaveBeenCalled();
    expect(input).toHaveAttribute("aria-expanded", "false");

    rerender(
      <SuggestionInput
        id="origin"
        value="Seoul"
        onChange={vi.fn()}
        onSelect={vi.fn()}
        enabled={false}
      />
    );
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(findSuggestions).not.toHaveBeenCalled();
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("selects an option on mouseDown/click without losing open state prematurely", async () => {
    findSuggestions.mockResolvedValue(MOCK_ITEMS);
    const onSelect = vi.fn();
    renderInput({ value: "Station", onSelect });

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    const option = screen.getAllByRole("option")[0];
    const mouseDownEvent = fireEvent.mouseDown(option);
    expect(mouseDownEvent).toBe(false);

    fireEvent.click(option);
    expect(onSelect).toHaveBeenCalledWith(MOCK_ITEMS[0]);
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("resets activeIndex when query changes externally via value prop", async () => {
    findSuggestions
      .mockResolvedValueOnce(MOCK_ITEMS)
      .mockResolvedValueOnce([MOCK_ITEMS[0]]);

    const { rerender } = renderInput({ value: "Station" });
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "origin-suggestions-1");

    rerender(
      <SuggestionInput
        id="origin"
        value="Seoul"
        onChange={vi.fn()}
        onSelect={vi.fn()}
        enabled={true}
      />
    );
    expect(input).not.toHaveAttribute("aria-activedescendant");

    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    const newOptions = screen.getAllByRole("option");
    expect(newOptions).toHaveLength(1);
    expect(newOptions[0]).toHaveAttribute("aria-selected", "false");
  });

  it("keeps parent suggestions when the list is dismissed", async () => {
    findSuggestions.mockResolvedValue(MOCK_ITEMS);
    const onSuggestionsChange = vi.fn();
    renderInput({ value: "Station", onSuggestionsChange });

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    expect(onSuggestionsChange).toHaveBeenLastCalledWith(MOCK_ITEMS);

    fireEvent.keyDown(input, { key: "Escape" });
    expect(onSuggestionsChange).toHaveBeenLastCalledWith(MOCK_ITEMS);
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps parent suggestions on Enter without an active option", async () => {
    findSuggestions.mockResolvedValue(MOCK_ITEMS);
    const onSelect = vi.fn();
    const onSuggestionsChange = vi.fn();
    renderInput({ value: "Gangnam", onSelect, onSuggestionsChange });

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(onSuggestionsChange).toHaveBeenLastCalledWith(MOCK_ITEMS);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onSuggestionsChange).toHaveBeenLastCalledWith(MOCK_ITEMS);
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("reopens loaded suggestions with ArrowDown after Escape", async () => {
    findSuggestions.mockResolvedValue(MOCK_ITEMS);
    renderInput({ value: "Station" });

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveAttribute("aria-expanded", "false");

    fireEvent.keyDown(input, { key: "ArrowDown" });

    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-activedescendant", "origin-suggestions-0");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });
});
