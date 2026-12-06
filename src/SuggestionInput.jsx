import { useEffect, useRef, useState } from "react";
import { findSuggestions } from "./api/routeApi.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { suggestionName } from "./i18n/messages.js";

const DEBOUNCE_MS = 300;
const MAX_CACHE_SIZE = 50;
const HANGUL_REGEX = /\p{Script=Hangul}/u;

function readCache(cache, key) {
  if (!cache.has(key)) return undefined;
  const value = cache.get(key);
  cache.delete(key);
  cache.set(key, value);
  return value;
}

function writeCache(cache, key, value, maxSize = MAX_CACHE_SIZE) {
  if (maxSize <= 0) return;
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= maxSize) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}

export default function SuggestionInput({
  id,
  value,
  onChange,
  onSelect,
  enabled,
  type = "place",
  placeholder,
  enterKeyHint,
}) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const [result, setResult] = useState(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  const listRef = useRef(null);
  const cacheRef = useRef(new Map());

  const query = value.trim();
  const [prevQuery, setPrevQuery] = useState(query);
  if (query !== prevQuery) {
    setPrevQuery(query);
    setActiveIndex(-1);
  }

  const canSuggest = enabled && open && !composing && query.length >= 2;
  const current = canSuggest && result?.query === query ? result : null;
  const suggestions = current?.items ?? [];
  const validActiveIndex =
    activeIndex >= 0 && activeIndex < suggestions.length ? activeIndex : -1;
  const listId = `${id}-suggestions`;
  const activeId = validActiveIndex >= 0 ? `${listId}-${validActiveIndex}` : undefined;

  useEffect(() => {
    if (!canSuggest) return;

    const cacheKey = `${type}:${language}:${query}`;
    const cached = readCache(cacheRef.current, cacheKey);
    if (cached !== undefined) {
      setResult({
        query,
        items: cached,
        status: cached.length ? "ready" : "empty",
      });
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setResult({ query, items: [], status: "loading" });
      try {
        const items = await findSuggestions(query, type, controller.signal);
        if (!controller.signal.aborted) {
          writeCache(cacheRef.current, cacheKey, items);
          setResult({
            query,
            items,
            status: items.length ? "ready" : "empty",
          });
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({
            query,
            items: [],
            status: "unavailable",
          });
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [canSuggest, language, query, type]);

  useEffect(() => {
    if (validActiveIndex >= 0 && listRef.current) {
      listRef.current.children[validActiveIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [validActiveIndex]);

  function close(clearResult = true) {
    setOpen(false);
    setActiveIndex(-1);
    if (clearResult) {
      setResult(null);
    }
  }

  function select(suggestion) {
    close(true);
    onSelect(suggestion);
  }

  function handleBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      close(true);
    }
  }

  function handleChange(event) {
    setOpen(true);
    setActiveIndex(-1);
    onChange(event.target.value);
  }

  function handleCompositionStart() {
    setComposing(true);
  }

  function handleCompositionEnd(event) {
    setComposing(false);
    setActiveIndex(-1);
    onChange(event.currentTarget.value);
  }

  function handleKeyDown(event) {
    if (composing || event.nativeEvent.isComposing) return;

    switch (event.key) {
      case "Escape":
        if (open) {
          event.preventDefault();
          close(true);
        }
        break;

      case "Enter":
        if (validActiveIndex >= 0 && suggestions[validActiveIndex]) {
          event.preventDefault();
          select(suggestions[validActiveIndex]);
        } else {
          close(false);
        }
        break;

      case "ArrowDown":
        if (!open && result?.query === query && result.items?.length) {
          event.preventDefault();
          setOpen(true);
          setActiveIndex(0);
          return;
        }
        if (!suggestions.length) return;
        event.preventDefault();
        setActiveIndex((prev) => {
          const base = prev >= 0 && prev < suggestions.length ? prev : -1;
          return Math.min(base + 1, suggestions.length - 1);
        });
        break;

      case "ArrowUp":
        if (!suggestions.length) return;
        event.preventDefault();
        setActiveIndex((prev) => {
          if (prev <= 0 || prev >= suggestions.length) return suggestions.length - 1;
          return prev - 1;
        });
        break;

      default:
        break;
    }
  }

  const showStatus = Boolean(current && current.status !== "ready");
  const hasSuggestions = suggestions.length > 0;
  const isExpanded = open && canSuggest && (hasSuggestions || showStatus);

  return (
    <div className="suggestion-field" onBlur={handleBlur}>
      <input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isExpanded}
        aria-controls={hasSuggestions ? listId : undefined}
        aria-activedescendant={activeId}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        maxLength={type === "station" ? 30 : 80}
        enterKeyHint={enterKeyHint}
        onFocus={() => setOpen(true)}
        onChange={handleChange}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        onKeyDown={handleKeyDown}
      />

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={showStatus ? "suggestion-panel suggestion-status" : "visually-hidden"}
      >
        {current ? t(`suggestions.${current.status}`, { count: suggestions.length }) : ""}
      </div>

      {hasSuggestions && (
        <ul
          ref={listRef}
          id={listId}
          className="suggestion-panel suggestion-list"
          role="listbox"
          aria-label={t("suggestions.label")}
        >
          {suggestions.map((suggestion, index) => {
            const optionId = `${listId}-${index}`;
            const label = suggestionName(suggestion, language);
            const localized = label !== suggestion.name;
            const isSelected = index === validActiveIndex;

            return (
              <li
                id={optionId}
                key={suggestion.id ?? optionId}
                role="option"
                tabIndex={-1}
                aria-selected={isSelected}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(suggestion)}
              >
                <strong lang={localized ? language : HANGUL_REGEX.test(label) ? "ko" : undefined}>
                  {label}
                </strong>
                {localized && <small lang="ko">{suggestion.name}</small>}
                {suggestion.type === "tollgate" && !localized && (
                  <small>{t("suggestions.tollgate")}</small>
                )}
                {suggestion.detail && <small lang="ko">{suggestion.detail}</small>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
