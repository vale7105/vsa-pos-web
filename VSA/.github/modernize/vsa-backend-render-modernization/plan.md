# Modernization Plan: VSA Backend Completion and Render Deployment

**Project**: VSA Backend

---

## Technical Framework

- **Language**: Java 21 Temurin; Python 3.12
- **Framework**: Spring Boot 4.1.3; FastAPI
- **Build Tool**: Maven Wrapper 3.9.9
- **Database**: Existing Supabase-hosted PostgreSQL
- **Key Dependencies**: Supabase Auth, Spring Security, PostgreSQL RLS, Redis, Pandas, Prophet
- **Backend Scope**: `/api/v1` backend services only
- **Out of Scope**: React 19 / TypeScript PWA implementation and local offline storage

---

## Overview

Complete the VSA backend for the existing Supabase dataset and Redis Cloud,
preserving `/api/v1` contracts and implementing the remaining backend gaps.
The implementation keeps the application branch `desarrollo`, uses additive
and reversible Supabase migrations, and never uses or exposes `service_role`.

The delivery is staged:

- Establish a frozen test baseline before code changes.
- Complete authentication, RLS, Redis, offline sale synchronization,
  Prophet analytics, migrations, and import support.
- Run Java and Python builds and isolated-database integration tests.
- Produce staging configuration for Render and Redis Cloud.
- Deploy and validate staging only after target confirmation.
- Production deployment remains blocked until explicit user approval.

---

## Migration Impact Summary

| Application | Original State | Target State | Authentication | Comments |
|-------------|----------------|--------------|----------------|----------|
| VSA Java API | Existing Spring backend | Completed Spring backend | Supabase JWT + RLS | Preserve `/api/v1` |
| VSA analytics | Reference Python forecast | Prophet/Pandas service | Backend-issued request | No purchase decisions |
| Supabase VSA | Existing live schema/data | Additive migrated schema | User JWT + RLS | No reset/delete |
| Redis | Local/embedded cache state | Redis Cloud cache | Redis credentials | Secure environment config |
| Import | Spreadsheet import gap | Per-row import report | Supabase JWT/RLS | No partial silent failures |
| Render | Not deployed/configured | Staging first, production gated | Render secrets | No Docker locally |

---

## Safety and Delivery Gates

- Before any Supabase mutation, verify the target project and URL correspond
  to VSA and an intended staging/isolated environment.
- Database changes must be additive, backward-compatible, tested, and paired
  with rollback SQL. Never execute initial provisioning or destructive reset.
- Offline synchronization must be idempotent. Stock shortage rejects the entire
  sale, creates no partial sale writes, and records a conflict.
- Never place Supabase, Redis, Render, or any other credentials in source,
  chat output, logs, or committed configuration.
- Do not mutate Render or Redis Cloud until access and target details are
  confirmed. Docker/Compose validation is unavailable because Docker is not
  available; this plan must stop for explicit Docker-based work.
- Production deployment requires explicit approval after staging evidence.
- All existing and new Java/Python tests must pass.

---

## Open Questions & Questionnaire

- [x] Q: What is the backend framework target? → A: Java 21 Temurin, Spring Boot 4.1.3, Maven Wrapper 3.9.9.
- [x] Q: What is the Python target? → A: Python 3.12 with Prophet and Pandas.
- [x] Q: What API routes must remain compatible? → A: Preserve `/api/v1` routes and payloads.
- [x] Q: Which database must the backend use? → A: Existing Supabase VSA data, with additive migrations and rollback.
- [x] Q: How should authentication work? → A: Supabase Auth JWT through Spring Security and PostgreSQL RLS.
- [x] Q: May service_role be used or exposed? → A: No.
- [x] Q: What is the deployment target? → A: Render backend plus Redis Cloud; staging first.
- [x] Q: When may production deploy? → A: Only after staging validation and explicit approval.
- [x] Q: Is frontend implementation in scope? → A: No; only backend readiness for React 19/TypeScript.
- [x] Q: How should offline stock conflicts behave? → A: Reject the entire sale, record conflict, and make no partial writes.
- [x] Q: Is integration testing required? → A: Yes, including isolated-database tests and contract validation.
- [x] Q: May Docker Compose be run in this session? → A: No; Docker is unavailable, so it must be reported as a blocker.
- [x] Q: What scale should be designed for? → A: 2 operators and roughly 100 recurring clients per day.
