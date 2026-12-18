"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Rótulo de campo. `cursor: pointer` só quando associado — rótulo solto não
 * deve prometer clique que não existe.
 */
export function Label({ className, htmlFor, ...props }: React.ComponentPropsWithoutRef<"label">) {
  return (
    <label
      htmlFor={htmlFor}
      data-slot="label"
      className={cn(
        "block text-sm font-semibold text-muted-foreground",
        htmlFor && "cursor-pointer",
        className,
      )}
      {...props}
    />
  );
}
