import mongoose from "mongoose";
import { DEFAULT_COMPANY_PROFILES } from "../config/company-profiles";
import { CompanyProfile } from "../models";

/**
 * Idempotently seeds configurable company simulation profiles.
 * Existing administrator customizations are preserved.
 */
export async function seedCompanyProfiles(): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;

  for (const profile of DEFAULT_COMPANY_PROFILES) {
    await CompanyProfile.findOneAndUpdate(
      { slug: profile.slug },
      { $setOnInsert: { ...profile, isConfigurable: true, isActive: true } },
      { upsert: true, new: true }
    );
  }

  console.info(`[RECRUITER] Verified ${DEFAULT_COMPANY_PROFILES.length} company simulation profiles`);
}
