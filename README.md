# BookSlot

Barbershop appointment booking website. Clients choose a service, a master and a free
time; the admin manages services, promo codes and every booking. The project also contains QA
documentation: requirements, a test plan, templates, a Postman collection and SQL checks.

**Stack:** Node.js, Express, SQLite, plain HTML, CSS and JavaScript.

## Features

- Registration and login, `client` and `admin` roles, hashed passwords
- Services, masters and working hours
- Booking, rescheduling and cancelling, no later than 2 hours before the visit
- Protection from double booking and from booking in the past
- Booking statuses: created, confirmed, completed, cancelled
- Search, filters and pages in the booking list
- Promo codes with an expiry date and a usage limit
- User profile with a photo (JPG or PNG, up to 2 MB)
- REST API with validation and Swagger UI
- Responsive layout

## Run

You need [Node.js 26](https://nodejs.org/) or newer.

```
npm install
npm start
```

- Website: http://localhost:3000
- API documentation (Swagger UI): http://localhost:3000/api-docs

The database with demo data is created on the first start.

| Command | What it does |
|---|---|
| `npm start` | Starts the website |
| `npm run seed` | Deletes all data and loads the demo data again |

If the website does not start after an update, the local database may have an old
structure: run `npm run seed`.

To change the port, copy `.env.example` to `.env` and edit it.

## Test accounts

Demo accounts for local use only.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@bookslot.test` | `Admin123!` |
| Client | `client@bookslot.test` | `Client123!` |
| Client | `maria@bookslot.test` | `Client123!` |

Demo promo codes: `WELCOME10` works, `SUMMER20` is expired, `LAST15` is used up.

## Structure

```
src/            server: routes, business rules, database schema, demo data
public/         website pages, styles and scripts
docs/           QA documentation and the OpenAPI description
postman/        API collection
sql/            queries for checking data
data/           local database and photos, created on start, not in git
```

## QA documentation

- [Requirements](docs/requirements.md)
- [Test plan](docs/test-plan.md)
- [Test cases](docs/test-cases.md)
- [Checklists](docs/checklists.md)
- [Bug report template](docs/bug-report-template.md)
- [OpenAPI description](docs/openapi.yaml)
- [Postman collection](postman/bookslot.postman_collection.json)
- [SQL checks](sql/data-checks.sql)
