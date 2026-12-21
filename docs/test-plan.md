# BookSlot test plan

## 1. Purpose
Check that BookSlot meets [the requirements](requirements.md) and is ready to be demonstrated.

## 2. Scope

In scope:
- accounts, roles and access
- services, masters, working hours and free time
- creating, moving and cancelling bookings, booking statuses
- search, filters and pages of the booking list
- promo codes
- user profile and photo upload
- admin day view
- REST API: validation, status codes, error format
- data in the SQLite database
- responsive layout

Out of scope:
- everything listed as out of scope in the requirements
- load testing and a full security audit

## 3. Test types

| Type | What is checked | Tools |
|---|---|---|
| Smoke | The app starts, login and booking work | Browser |
| Functional | Requirements and business rules | Browser |
| Negative | Invalid, empty and boundary values | Browser, Postman |
| API | Requests, responses, access rights | Postman, Swagger UI |
| Database | Stored data matches the interface | SQL, DB Browser for SQLite |
| UI and responsive | Layout at different widths | Browser DevTools |
| Regression | Main scenarios after a fix | Browser, Postman |

## 4. Test design techniques
- Equivalence partitioning and boundary values: field lengths, prices, the 2-hour limit, photo size, promo code dates.
- Decision table: role, booking owner and time left before the visit.
- State transition: booking statuses.
- Exploratory testing of the booking form.

## 5. Environment
- Local run at `http://localhost:3000`, Node.js 26.
- Browsers: current versions of Chrome and Firefox.
- Widths: 320, 375, 768 and 1280 px.
- Test data: `npm run seed` returns the database to its initial state.

## 6. Entry criteria
- The app starts with `npm install` and `npm start`.
- The requirements are reviewed and the test data is loaded.

## 7. Exit criteria
- All planned test cases are executed.
- There are no open bugs with Blocker or Critical severity.
- Other open bugs are described and accepted.

## 8. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Double booking | High | Test overlaps, neighbouring visits and simultaneous requests |
| Mistakes near time limits | High | Boundary tests around 2 hours and the current time |
| Access to other people's bookings | High | Repeat every API request with each role |
| Promo code used more times than allowed | Medium | Test the last use, cancelling and simultaneous requests |
| Harmful file uploaded as a photo | Medium | Test wrong types, renamed files and size limits |
| Demo dates become old | Medium | Reset data before each test session |

## 9. Deliverables
- [Test cases](test-cases.md)
- [Checklists](checklists.md)
- Bug reports based on [the template](bug-report-template.md)
- Postman collection and SQL queries
