---
name: zomate-trust-safety-compliance
description: >-
  Enforce ZôMate location fuzzing, Vietnam Law 44/2019/QH14 (18+ alcohol safety), Decree 13/2023/ND-CP data privacy, Trust Score rules, and content filtering.
  Use when designing or auditing location APIs, KYC/age gates, reporting/banning flows, user profile deletion, or user-generated text fields.
---

# ZôMate Trust, Safety & Legal Compliance Specialist

Guard user physical safety, geo-privacy, and Vietnamese legal compliance across all ZôMate features.

## Non-Negotiable Checklist

1. **Location Fuzzing (`200m–400m`)**: Verify no public discovery, radar, or group-table payload exposes `exact_location` (`exact_lat`, `exact_lng`). Always emit deterministic session-scoped `fuzzed_location` offset `200m–400m` and distance rounded to `0.1 km` (`< 0.5 km` under 500m).
2. **Age Gate (Law 44/2019/QH14)**: Reject registration and protected endpoints for age `< 18`. Reject copy promoting binge or forced drinking.
3. **Personal Data Protection (Decree 13/2023/ND-CP)**: Enforce explicit consent flags for GPS & KYC Selfie, maintain `DELETE /api/profile/me` permanent erasure, and schedule 24-hour post-expiry purge of detailed GPS logs.
4. **Trust Score Engine**: Init `85/100` (`+15` KYC → `100`), good review `+2`, confirmed No-Show `-15`. Score `< 50` triggers 7-day `shadowbanned`; `>= 2` independent severe reports (`booking_bar_scam`, `harassment`, `forced_drinking`) triggers permanent `banned`.
5. **Content Filter**: Enforce max `140` chars on `status_quote` and block phone numbers, external URLs, and solicitation/booking-bar terms.
