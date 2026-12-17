"use client";

import React from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export function PrintButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <Button type="button" onClick={() => window.print()} className="print:hidden">
      <Printer className="h-4 w-4" /> {label}
    </Button>
  );
}
