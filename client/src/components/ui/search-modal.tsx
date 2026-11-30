import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  CheckCheck,
  FileDown,
  Filter,
  ListPlus,
  Mail,
  MessageSquare,
  Plus,
  Search,
  Share2,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchTag {
  label: string;
  icon?: React.ReactNode;
}

export interface SearchResultAction {
  icon: React.ReactNode;
  label?: string;
  onClick?: () => void;
}

export interface SearchResult {
  name: string;
  meta?: string;
  avatar?: string;
  href?: string;
  actions?: SearchResultAction[];
}

export interface QuickAction {
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  onClick?: () => void;
}

export interface SearchFile {
  name: string;
  ext?: string;
  icon?: React.ReactNode;
  verified?: boolean;
  onShare?: () => void;
}

export interface SearchModalProps {
  placeholder?: string;
  tags?: SearchTag[];
  results?: SearchResult[];
  quickActions?: QuickAction[];
  files?: SearchFile[];
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  onSelectResult?: (result: SearchResult, index: number) => void;
  className?: string;
  modal?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  hotkey?: string | null;
  closeOnEscape?: boolean;
  overlayClassName?: string;
}

const ICON = "h-[18px] w-[18px] text-neutral-400 dark:text-neutral-500";

export function SearchModal({
  placeholder = "Search people, events, groups…",
  tags = [],
  results = [],
  quickActions = [],
  files = [],
  defaultQuery = "",
  onQueryChange,
  onSelectResult,
  className,
  modal = false,
  open,
  defaultOpen = false,
  onOpenChange,
  hotkey = "k",
  closeOnEscape = true,
  overlayClassName,
}: SearchModalProps) {
  const [query, setQuery] = useState(defaultQuery);
  const [activeTags, setActiveTags] = useState<SearchTag[]>(tags);
  const inputRef = useRef<HTMLInputElement>(null);
  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const actualOpen = isControlled ? open : internalOpen;

  const setOpen = useCallback(
    (value: boolean) => {
      if (!isControlled) setInternalOpen(value);
      onOpenChange?.(value);
    },
    [isControlled, onOpenChange]
  );

  const openRef = useRef(actualOpen);
  const setOpenRef = useRef(setOpen);
  useEffect(() => {
    openRef.current = actualOpen;
    setOpenRef.current = setOpen;
  });

  useEffect(() => {
    setQuery(defaultQuery);
  }, [defaultQuery]);

  useEffect(() => {
    setActiveTags(tags);
  }, [tags]);

  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (hotkey && e.key.toLowerCase() === hotkey.toLowerCase() && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpenRef.current(!openRef.current);
      } else if (closeOnEscape && e.key === "Escape" && openRef.current) {
        setOpenRef.current(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal, hotkey, closeOnEscape]);

  useEffect(() => {
    if (modal && actualOpen) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [modal, actualOpen]);

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return results;
    return results.filter((r) => `${r.name} ${r.meta ?? ""}`.toLowerCase().includes(q));
  }, [query, results]);

  const handleQuery = (value: string) => {
    setQuery(value);
    onQueryChange?.(value);
  };

  const panel = (
    <div
      role={modal ? "dialog" : undefined}
      aria-modal={modal ? true : undefined}
      className={cn(
        "mx-auto w-full max-w-xl overflow-hidden rounded-t-2xl border backdrop-blur-xl sm:rounded-2xl",
        "border-black/[0.07] bg-white/90 text-neutral-900 shadow-[0_10px_40px_-14px_rgba(0,0,0,0.22)]",
        "dark:border-white/[0.08] dark:bg-neutral-900/90 dark:text-white dark:shadow-[0_18px_50px_-16px_rgba(0,0,0,0.7)]",
        className
      )}
    >
      <div className="flex items-center gap-2 border-b border-black/[0.06] px-3 py-3 dark:border-white/[0.08]">
        <Search className={ICON} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => handleQuery(e.target.value)}
          placeholder={placeholder}
          aria-label="Search"
          className="min-w-0 flex-1 bg-transparent px-1 text-base text-current outline-none placeholder:text-neutral-400 sm:text-sm dark:placeholder:text-neutral-500"
        />
        <span className="hidden items-center gap-1 rounded-md border border-black/10 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400 sm:flex dark:border-white/10">
          ⌘ {modal && hotkey ? hotkey.toUpperCase() : "K"}
        </span>
        {modal ? (
          <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200">
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {activeTags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-black/[0.06] px-3 py-2.5 dark:border-white/[0.08]">
          <span className="text-[11px] uppercase tracking-wide text-neutral-400">Looking for</span>
          {activeTags.map((tag, i) => (
            <span
              key={`${tag.label}-${i}`}
              className="flex items-center gap-1.5 rounded-full bg-black/[0.04] py-1 pl-2.5 pr-2 text-[13px] ring-1 ring-inset ring-black/[0.04] dark:bg-white/[0.06] dark:ring-white/[0.06]"
            >
              {tag.icon}
              {tag.label}
              <button
                type="button"
                onClick={() => setActiveTags((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label={`Remove ${tag.label}`}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="max-h-[min(62vh,28rem)] overflow-y-auto p-2">
        {results.length > 0 || query.trim() ? (
          <div className="mb-3">
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
              Results {filteredResults.length}
            </p>
            {filteredResults.length === 0 ? (
              <p className="px-2.5 py-3 text-sm text-neutral-400">No matches.</p>
            ) : (
              filteredResults.map((result, i) => (
                <button
                  key={`${result.name}-${i}`}
                  type="button"
                  onClick={() => onSelectResult?.(result, i)}
                  className="group relative flex w-full items-center rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                >
                  {result.avatar ? (
                    <img src={result.avatar} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10" />
                  ) : (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                      <Users className="h-3.5 w-3.5 text-neutral-400" />
                    </span>
                  )}
                  <span className="ml-2.5 min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{result.name}</span>
                    {result.meta ? <span className="block truncate text-xs text-neutral-400">{result.meta}</span> : null}
                  </span>
                  {result.actions?.map((action, ai) => (
                    <span
                      key={ai}
                      role="presentation"
                      onClick={(e) => {
                        e.stopPropagation();
                        action.onClick?.();
                      }}
                      className="ml-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    >
                      {action.icon}
                    </span>
                  ))}
                </button>
              ))
            )}
          </div>
        ) : null}

        {quickActions.length > 0 ? (
          <div>
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Quick actions</p>
            {quickActions.map((action, i) => (
              <button
                key={`${action.label}-${i}`}
                type="button"
                onClick={action.onClick}
                className="relative flex w-full items-center rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
              >
                <span className="mr-2.5 text-neutral-400">{action.icon ?? <Plus className="h-4 w-4" />}</span>
                <span className="flex-1 text-sm">{action.label}</span>
                {action.shortcut ? (
                  <kbd className="rounded border border-black/10 px-1.5 py-0.5 text-[10px] text-neutral-400 dark:border-white/10">
                    {action.shortcut}
                  </kbd>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}

        {files.length > 0 ? (
          <div className="mt-2">
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Files</p>
            {files.map((file, i) => (
              <div key={`${file.name}-${i}`} className="flex items-center rounded-lg px-2.5 py-2">
                {file.icon ?? <FileDown className={ICON} />}
                <span className="ml-2 text-sm">
                  {file.name}
                  {file.ext ? <span className="text-neutral-400">{file.ext}</span> : null}
                </span>
                {file.verified ? <CheckCheck className="ml-2 h-3.5 w-3.5 text-emerald-500" /> : null}
                {file.onShare ? (
                  <button type="button" onClick={file.onShare} className="ml-auto text-neutral-400 hover:text-neutral-700">
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (!modal) return panel;
  if (!actualOpen) return null;

  return (
    <div
      onClick={() => setOpen(false)}
      aria-hidden={!actualOpen}
      className={cn(
        "fixed inset-0 z-50 items-end justify-center p-0 transition-opacity duration-200 sm:items-start sm:p-4 sm:pt-[12vh]",
        actualOpen ? "flex opacity-100" : "hidden pointer-events-none opacity-0",
        overlayClassName
      )}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "relative z-10 w-full max-w-xl transition-all duration-200 ease-out sm:px-0",
          actualOpen ? "translate-y-0 scale-100 opacity-100" : "translate-y-4 scale-[0.98] opacity-0 sm:-translate-y-2"
        )}
      >
        {panel}
      </div>
    </div>
  );
}

export default SearchModal;

export { Building2, Filter, ListPlus, Mail, MessageSquare, Users };
