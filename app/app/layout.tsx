"use client";

import React from "react";
import { LayoutGroup } from "framer-motion";

export default function CustomerAppLayout({ children }: { children: React.ReactNode }) {
  return <LayoutGroup id="customer-app-shell">{children}</LayoutGroup>;
}
