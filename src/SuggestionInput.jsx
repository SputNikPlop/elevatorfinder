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
  onSuggestionsChange,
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
  const onSuggestionsChangeRef = useRef(onSuggestionsChange);
  onSuggestionsChangeRef.current = onSuggestionsChange;

  const safeValue = String(value ?? "");
  const query = safeValue.trim();
  const cacheKey = `${type}:${language}:${query}`;

  const [prevKey, setPrevKey] = useState(cacheKey);
  if (cacheKey !== prevKey) {
    setPrevKey(cacheKey);
    setActiveIndex(-1);
  }

  const canFetch = Boolean(enabled && !composing && query.length >= 2);
  const canSuggest = Boolean(open && canFetch);
  const matchedResult = result?.key === cacheKey ? result : null;
  const current = canSuggest ? matchedResult : null;
  const suggestions = current?.items ?? [];
  const validActiveIndex =
    activeIndex >= 0 && activeIndex < suggestions.length ? activeIndex : -1;
  const listId = `${id}-suggestions`;
  const activeId =
    validActiveIndex >= 0 ? `${listId}-${validActiveIndex}` : undefined;

  useEffect(() => {
    if (!canFetch || !matchedResult || matchedResult.status === "loading") {
      onSuggestionsChangeRef.current?.([]);
      return;
    }
    onSuggestionsChangeRef.current?.(matchedResult.items);
  }, [canFetch, matchedResult]);

  useEffect(() => {
    if (!canSuggest) return;

    const cached = readCache(cacheRef.current, cacheKey);
    if (cached !== undefined) {
      setResult({
        key: cacheKey,
        items: cached,
        status: cached.length ? "ready" : "empty",
      });
      return;
    }

    const controller = new AbortController();
    setResult({ key: cacheKey, items: [], status: "loading" });

    const timer = window.setTimeout(async () => {
      try {
        const raw = await findSuggestions(query, type, controller.signal);
        const items = Array.isArray(raw) ? raw : [];
        if (!controller.signal.aborted) {
          if (items.length > 0) {
            writeCache(cacheRef.current, cacheKey, items);
          }
          setResult({
            key: cacheKey,
            items,
            status: items.length ? "ready" : "empty",
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (import.meta.env?.DEV) {
            console.error("Suggestion lookup failed:", error);
          }
          setResult({
            key: cacheKey,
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
  }, [cacheKey, canSuggest, query, type]);

  useEffect(() => {
    if (validActiveIndex >= 0 && listRef.current) {
      listRef.current.children[validActiveIndex]?.scrollIntoView({
        block: "nearest",
      });
    }
  }, [validActiveIndex]);

  function close(clearResult = false) {
    setOpen(false);
    setActiveIndex(-1);
    if (clearResult) {
      setResult(null);
    }
  }

  function select(suggestion) {
    close(false);
    onSelect?.(suggestion);
  }

  function handleBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      close(false);
    }
  }

  function handleChange(event) {
    setOpen(true);
    setActiveIndex(-1);
    onChange?.(event.target.value);
  }

  function handleCompositionStart() {
    setComposing(true);
  }

  function handleCompositionEnd(event) {
    setComposing(false);
    setActiveIndex(-1);
    onChange?.(event.currentTarget.value);
  }

  function handleKeyDown(event) {
    if (composing || event.nativeEvent.isComposing) return;

    switch (event.key) {
      case "Escape":
        if (open) {
          event.preventDefault();
          close(false);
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
      case "ArrowUp": {
        if (!open && canFetch) {
          event.preventDefault();
          setOpen(true);
          const count = matchedResult?.items.length ?? 0;
          if (count > 0) {
            setActiveIndex(event.key === "ArrowDown" ? 0 : count - 1);
          }
          return;
        }
        if (!suggestions.length) return;
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex((prev) => {
          const hasValid = prev >= 0 && prev < suggestions.length;
          const base = hasValid ? prev : direction === 1 ? -1 : 0;
          return (base + direction + suggestions.length) % suggestions.length;
        });
        break;
      }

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
        value={safeValue}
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
        onMouseDown={(event) => event.preventDefault()}
        className={
          showStatus ? "suggestion-panel suggestion-status" : "visually-hidden"
        }
      >
        {current
          ? t(`suggestions.${current.status}`, { count: suggestions.length })
          : ""}
      </div>

      {hasSuggestions && (
        <ul
          ref={listRef}
          id={listId}
          className="suggestion-panel suggestion-list"
          role="listbox"
          aria-label={t("suggestions.label")}
          onMouseDown={(event) => event.preventDefault()}
        >
          {suggestions.map((suggestion, index) => {
            const optionId = `${listId}-${index}`;
            const label = suggestionName(suggestion, language);
            const localized = label !== suggestion.name;
            const isSelected = index === validActiveIndex;

            return (
              <li
                id={optionId}
                key={suggestion.id ?? `${suggestion.name}-${index}`}
                role="option"
                tabIndex={-1}
                aria-selected={isSelected}
                onClick={() => select(suggestion)}
              >
                <strong
                  lang={
                    localized
                      ? language
                      : HANGUL_REGEX.test(label)
                        ? "ko"
                        : undefined
                  }
                >
                  {label}
                </strong>
                {suggestion.noData && <span className="suggestion-no-data">{t("station.badgeNoData")}</span>}
                {localized && <small lang="ko">{suggestion.name}</small>}
                {suggestion.type === "tollgate" && !localized && (
                  <small>{t("suggestions.tollgate")}</small>
                )}
                {suggestion.detail && (
                  <small
                    lang={
                      HANGUL_REGEX.test(suggestion.detail) ? "ko" : undefined
                    }
                  >
                    {suggestion.detail}
                  </small>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
