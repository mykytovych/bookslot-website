# BookSlot

Barbershop appointment booking website. Clients choose a service, a master and a free
time; the admin manages services and sees every booking. The project also contains QA
documentation: requirements, a test plan, templates, a Postman collection and SQL checks.

**Stack:** Node.js, Express, SQLite, plain HTML, CSS and JavaScript.

## Features

- Registration and login, `client` and `admin` roles, hashed passwords
- Services, masters and working hours
- Booking, rescheduling and cancelling, no later than 2 hours before the visit
- Protection from double booking and from booking in the past
- REST API with validation
- Responsive layout

## Run

You need [Node.js 26](https://nodejs.org/) or newer.

```
npm install
npm start
```

Open http://localhost:3000. The database with demo data is created on the first start.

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

## Structure

```
src/            server: routes, business rules, database schema, demo data
public/         website pages, styles and scripts
docs/           QA documentation
postman/        API collection
sql/            queries for checking data
data/           local database, created on start, not in git
```

## QA documentation

- [Requirements](docs/requirements.md)
- [Test plan](docs/test-plan.md)
- [Test cases](docs/test-cases.md)
- [Checklists](docs/checklists.md)
- [Bug report template](docs/bug-report-template.md)
- [Postman collection](postman/bookslot.postman_collection.json)
- [SQL checks](sql/data-checks.sql)
