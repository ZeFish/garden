---
title: "@stnd/server"
status: active
maturity: tree
type: package
tags:
  - package
  - stnd
---

# @stnd/server

Standard server-side infrastructure and utilities.

## Overview

This package provides the foundational classes and middleware for building server-side logic in Standard applications. It includes base classes for models and roots, as well as utilities for authentication, CORS, error handling, and internationalization.

## Key Exports

### StandardRoot
The base orchestrator for a Standard application. It manages environment variables, KV bindings, and visitor context.

### StandardModel
The base class for domain models. Provides a consistent pattern for data access and business logic.

### Authentication (`/auth`)
Utilities for JWT-based authentication and session management.
- `signJWT(payload, secret)`
- `verifyJWT(token, secret)`
- `getSession(request, secret, cookieName)`
- `createSession(data, secret)`

### Error Handling (`/errors`)
A robust error framework with HTTP semantics.
- `Errors`: A collection of pre-defined error types (e.g., `authRequired`, `notFound`, `forbidden`).
- `handleError(error)`: A unified error handler.
- `withErrorHandling(handler)`: A higher-order function to wrap API handlers.

### CORS (`/cors`)
Middleware utilities for handling Cross-Origin Resource Sharing.
- `getCorsHeaders(origin)`
- `handleCorsPreflight(request)`

### i18n (`/i18n`)
Server-side language detection and management.
- `detectLanguage(request)`: Detects user language from headers or cookies.
- `getSupportedLanguages()`: Returns a list of supported locales.

## Usage

```typescript
import { StandardRoot, StandardModel } from "@stnd/server";

class MyRoot extends StandardRoot {
  // Custom root logic
}

class MyModel extends StandardModel {
  // Custom model logic
}
```
