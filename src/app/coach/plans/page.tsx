"use client";

import React from "react";
import { RoleGuard } from "@/components/RoleGuard";
import PlansPage from "@/app/programs/page";

export default function CoachPlansRoute() {
  return (
    <RoleGuard allow="coach">
      <PlansPage />
    </RoleGuard>
  );
}
