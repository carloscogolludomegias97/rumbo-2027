"use client";

import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { addTag } from "./logic";

type Props = {
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  text: string;
  onTextChange: (text: string) => void;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/** Etiquetas como fichas; se añaden con Intro o coma. */
export function TagInput({ tags, onTagsChange, text, onTextChange, ...a11y }: Props) {
  const commit = (raw: string) => {
    onTagsChange(addTag(tags, raw));
    onTextChange("");
  };
  return (
    <div className="space-y-2">
      <Input
        {...a11y}
        value={text}
        autoComplete="off"
        placeholder="Escribe y pulsa Intro"
        onChange={(e) => (e.target.value.includes(",") ? commit(e.target.value) : onTextChange(e.target.value))}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !text.trim()) return;
          e.preventDefault();
          commit(text);
        }}
        onBlur={() => text.trim() && commit(text)}
      />
      {tags.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                onClick={() => onTagsChange(tags.filter((t) => t !== tag))}
                aria-label={`Quitar etiqueta ${tag}`}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-secondary px-2.5 text-sm pointer-coarse:min-h-11"
              >
                {tag}
                <X className="size-3.5 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
