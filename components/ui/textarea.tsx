import * as React from "react";

import { cn } from "@/lib/utils";

/** Área de texto com o mesmo contrato de estado do `Input`. */
export interface TextareaProps extends React.ComponentPropsWithoutRef<"textarea"> {
  invalido?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalido = false, rows = 4, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      data-slot="textarea"
      aria-invalid={invalido || undefined}
      className={cn(
        "block w-full rounded-sm border border-field-border bg-input px-2 py-1.5 text-sm text-foreground",
        "placeholder:text-muted-foreground",
        "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
        "read-only:bg-muted read-only:text-muted-foreground",
        "disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground",
        invalido && "border-destructive",
        className,
      )}
      {...props}
    />
  );
});
