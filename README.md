# DevFlow — Collaborative Project Management Platform

A student-built project management SaaS using **React + Node.js + Express + PostgreSQL**.

## Monorepo
- `client/`: React + Vite frontend
- `server/`: Express API using MVC-style modules
- `docs/`: architecture, setup, [environment configuration](docs/ENVIRONMENT.md), [pagination](docs/PAGINATION.md), and contribution guides
- `docker-compose.yml`: local PostgreSQL

## Prerequisites
Node.js 20+, npm 10+, Docker Desktop (recommended).

## Quick start
1. Copy `server/.env.example` to `server/.env` (see [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) for variable details and production requirements).
2. Start PostgreSQL: `docker compose up -d`.
3. Install dependencies: `npm install`.
4. Generate Prisma client and migrate: `npm run db:generate && npm run db:migrate`.
5. Start both apps: `npm run dev`.

Frontend: http://localhost:5173  
API base for new routes: http://localhost:5000/api/v1  
Health: http://localhost:5000/api/v1/health (legacy alias: /api/health)

## API versioning
New API routes must be registered under `/api/v1`. Keep existing unversioned routes available as compatibility aliases while clients migrate. Introduce `/api/v2` only for intentionally breaking API changes; do not silently change the contract of an existing version.

## Student contribution
Read [CONTRIBUTING.md](CONTRIBUTING.md), choose an open issue, wait for assignment, create a feature branch, and submit a pull request referencing the issue. Do not work on an issue assigned to another student.

## API

### Authentication

#### Login

`POST /api/v1/auth/login`

Authenticates a user with email and password and returns a signed JWT.

**Request body**

```json
{
  "email": "student@example.com",
  "password": "yourPassword"
}
```

**Successful response (`200 OK`)**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "id": "<USER_ID>",
      "name": "Student",
      "email": "student@example.com"
    }
  }
}
```

**Invalid credentials (`401 Unauthorized`)**

```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

The same generic message is returned when the email does not exist or the password is incorrect.

**Validation failure (`400 Bad Request`)**

```json
{
  "success": false,
  "message": "Validation failed"
}
```

Returned when required fields are missing or the request body is invalid (for example, an invalid email format).

**Using the token**

Include the returned JWT in the `Authorization` header for protected endpoints:

```http
Authorization: Bearer <JWT_TOKEN>
```

Note: protected routes that consume this token are not implemented as part of this issue.

## Project status
This repository contains the initial working foundation. Features are intentionally divided into GitHub issues for student implementation.
