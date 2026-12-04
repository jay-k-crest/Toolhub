import React, { useState, useEffect, useRef } from "react";
import { Search, Calculator, ArrowRight } from "lucide-react";
import { loadSearchTools, type SearchToolItem } from "../../lib/search-tools";

interface HomepageSearchProps {
  toolsUrl: string;
}

export default function HomepageSearch({ toolsUrl }: HomepageSearchProps) {
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [tools, setTools] = useState<SearchToolItem[]>([]);
  const [toolsLoaded, setToolsLoaded] = useState(false);
  const [toolsLoading, setToolsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState(-1);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const ensureToolsLoaded = async () => {
    if (toolsLoaded || toolsLoading) {
      return;
    }

    setToolsLoading(true);
    setLoadError(false);
    try {
      const loadedTools = await loadSearchTools(toolsUrl);
      setTools(loadedTools);
      setToolsLoaded(true);
    } catch {
      setLoadError(true);
    } finally {
      setToolsLoading(false);
    }
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const term = query.trim().toLowerCase();
  const filtered = term === ""
    ? []
    : tools.filter(t => 
        t.name.toLowerCase().includes(term) ||
        t.shortDesc.toLowerCase().includes(term)
      ).slice(0, 6);
  const expanded = showDropdown && filtered.length > 0;

  return (
    <div className="relative w-full max-w-2xl mx-auto" ref={dropdownRef}>
      <div className="relative">
        <Search className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted" />
        <input
          aria-label="Search tools"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? "homepage-search-results" : undefined}
          aria-activedescendant={expanded && selected >= 0 ? `homepage-search-option-${selected}` : undefined}
          placeholder="Search 100+ free calculators & developer tools (e.g. AI Chat Exporter, EMI, JSON, BMI)..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(-1);
            setShowDropdown(true);
            void ensureToolsLoaded();
          }}
          onFocus={() => {
            setShowDropdown(true);
            void ensureToolsLoaded();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setShowDropdown(false);
              setSelected(-1);
            } else if (filtered.length && ["ArrowDown", "ArrowUp"].includes(event.key)) {
              event.preventDefault();
              setShowDropdown(true);
              const step = event.key === "ArrowDown" ? 1 : -1;
              const index = selected < 0 && step < 0 ? filtered.length - 1 : (selected + step + filtered.length) % filtered.length;
              setSelected(index);
              document.getElementById(`homepage-search-option-${index}`)?.scrollIntoView({ block: "nearest" });
            } else if (event.key === "Enter" && expanded) {
              event.preventDefault();
              const tool = filtered[selected < 0 ? 0 : selected];
              window.location.assign(`/${tool.categorySlug}/${tool.slug}/`);
            }
          }}
          className="h-13 w-full rounded-xl border border-input bg-card pl-12 pr-4 text-sm sm:text-base text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
        />
      </div>

      {showDropdown && toolsLoading && (
        <div role="status" className="absolute top-full left-0 right-0 mt-2 z-30 rounded-lg border border-border bg-card p-4 text-center text-sm text-muted shadow-lg">
          Loading tools...
        </div>
      )}

      {expanded && (
        <div className="absolute top-full left-0 right-0 mt-2 z-30 max-h-[300px] overflow-y-auto rounded-lg border border-border bg-card shadow-lg">
          <ul id="homepage-search-results" role="listbox" aria-label="Matching tools" className="p-2">
            {filtered.map((tool, index) => (
              <li key={tool.slug} role="presentation">
                <a
                  id={`homepage-search-option-${index}`}
                  role="option"
                  aria-selected={selected === index}
                  href={`/${tool.categorySlug}/${tool.slug}/`}
                  className={`flex items-center justify-between gap-3 rounded-md px-4 py-3 text-sm text-foreground hover:bg-secondary transition-colors ${selected === index ? "bg-secondary" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <Calculator className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <p className="font-semibold">{tool.name}</p>
                      <p className="text-xs text-muted truncate max-w-[280px] sm:max-w-[400px]">{tool.shortDesc}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showDropdown && loadError && (
        <p role="status" className="absolute top-full inset-x-0 mt-2 z-30 rounded-lg border border-border bg-card p-4 text-sm text-muted shadow-lg">
          Search is temporarily unavailable. Browse the categories below.
        </p>
      )}
      {showDropdown && query.trim() !== "" && !toolsLoading && toolsLoaded && filtered.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-30 rounded-lg border border-border bg-card p-4 text-center text-sm text-muted shadow-lg">
          No tools found matching "{query}"
        </div>
      )}
    </div>
  );
}
