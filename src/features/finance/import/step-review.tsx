"use client";

import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/shared/page";
import { useSession } from "@/lib/data/session";
import { useTable } from "@/lib/data/use-table";
import { createCategorizer } from "./categorize";
import { findDuplicates, hashKeys, sha256Hex } from "./duplicates";
import { ReviewList, type ReviewRow } from "./review-list";
import type { ParsedRow, RowError } from "./types";

export interface ImportResult {
  imported: number;
  duplicates: number;
  skipped: number;
  failed: number;
}

interface Props {
  rows: ParsedRow[];
  errors: RowError[];
  onBack: () => void;
  onDone: (result: ImportResult) => void;
}

/** Espera a los datos y a los hashes antes de montar la lista editable. */
export function StepReview(props: Props) {
  const { userId } = useSession();
  const transactions = useTable("transactions");
  const categories = useTable("categories");
  const [hashes, setHashes] = useState<string[] | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all(hashKeys(props.rows).map(sha256Hex)).then((h) => {
      if (alive) setHashes(h);
    });
    return () => {
      alive = false;
    };
  }, [props.rows]);

  if (!hashes || transactions.isLoading || categories.isLoading) return <ListSkeleton rows={6} />;

  const build = (): ReviewRow[] => {
    const categorize = createCategorizer(categories.rows, transactions.rows.filter((t) => t.created_by === userId));
    const states = findDuplicates(props.rows, hashes, transactions.rows, userId);
    return props.rows.map((r, i) => ({
      ...r,
      hash: hashes[i],
      duplicate: states[i],
      include: states[i] !== "duplicate",
      categoryId: categorize(r.description, r.kind),
    }));
  };

  return <ReviewList {...props} build={build} />;
}
